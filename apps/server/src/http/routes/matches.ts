/**
 * @file   apps/server/src/http/routes/matches.ts
 * @module server/http
 * @brief  Match routes under /api/v1: list, create, detail, state, join, start, host controls.
 *
 * Responsibility: GET /matches (open, running, recent; `mine`: own unfinished matches, ./myMatches,
 *                 D39), POST /matches (match.create; 503 MAINTENANCE during `sbr maintenance on`
 *                 except the load check's host, 12 §5; an organizer must name a published preset,
 *                 else 403 PRESET_REQUIRED; `testRound: true` only from a host or an admin, else 403
 *                 (K139); Admins, load check and dev tools may go without,
 *                 ./startPresets), GET /matches/:code, …/state?since= (live view, ./matchViews;
 *                 recap in a royale pause, D20; watchers add &follow= and &known=, D24), POST
 *                 …/join, GET …/away-summary (./awaySummary), the host's routes (./matchHost; /bots
 *                 in development). Engine errors become 4xx with their code.
 * Depends on:     fastify, zod, @sbr/application, ../../match/*, ../../db/pool,
 *                 ../../config/maintenance, ./awaySummary, ./matchHost, ./matchInput, ./matchViews,
 *                 ./myMatches, ./matchRouteDeps (types), ./routeAccess,
 *                 ../../view/liveViews (types), ../../view/watchView
 * Used by:        ../app
 * Spec:           docs/spec/05-api-design.md §2.3, §3; docs/spec/11-admin-panel.md §3.2; docs/spec/01-game-design.md §5, §6
 */
import { matchIdByCode } from '../../match/records.js';
import { SCREEN_DEFAULTS } from '@sbr/contracts';
import type { FastifyInstance, FastifyRequest } from 'fastify';

import { maySetTestRound, mayTest } from '../../auth/testers.js';
import { registerAwaySummary } from './awaySummary.js';
import { registerHostRoutes } from './matchHost.js';
import { myMatches } from './myMatches.js';
import type { WatchQuery } from '../../view/watchView.js';
import { createBody, sendEngineError, toCreateInput } from './matchInput.js';
import { liveView, matchSummary } from './matchViews.js';
import { mayGoWithoutPreset, presetInput } from './startPresets.js';
import type { MatchRouteDeps } from './matchRouteDeps.js';
import { maintenanceExempt, requirePermission } from './routeAccess.js';

// Open and running matches, and those finished in the last day, newest first.
function registerMatchList(app: FastifyInstance, deps: MatchRouteDeps): void {
  app.get('/api/v1/matches', async (request) => {
    // A test round is listed for a tester, host or admin only; a removed one for no one (K139).
    const rows = await deps.pool.query<{ id: string }>(
      `SELECT id FROM sbr.matches
        WHERE (status IN ('lobby', 'running')
          OR (status IN ('finished', 'aborted') AND finished_at > now() - interval '1 day'))
          AND removed_at IS NULL AND ($2 OR NOT test_round)
       ORDER BY created_at DESC LIMIT $1`,
      [deps.screens?.().matchList ?? SCREEN_DEFAULTS.matchList, mayTest(request.session)],
    );
    // `peek`: listing a match does not keep it in memory (it leaves the cache when idle).
    const matches = await Promise.all(rows.rows.map((r) => deps.engine.runner.peek(r.id)));
    const viewer = request.session?.accountId ?? null;
    const summaries = matches.map((m) => matchSummary(m, viewer, deps.engine.clockFacts(m)));
    // The caller's own matches in the same answer, so the lobby never shows two states (D39).
    const mine =
      viewer === null
        ? []
        : await myMatches(deps.pool, viewer, summaries, mayTest(request.session));
    return { matches: summaries, mine };
  });
}

// The live view a screen folds (./matchViews), from one shared replay per match.
function registerStateRoute(app: FastifyInstance, deps: MatchRouteDeps): void {
  // One replay per match, shared with the live frames (../../realtime/liveSteps).
  const views = deps.views;
  app.get<{ Params: { code: string }; Querystring: WatchParams & { since?: string } }>(
    '/api/v1/matches/:code/state',
    async (request, reply) => {
      const id = await matchIdByCode(deps.pool, request.params.code, mayTest(request.session));
      if (id === null) return reply.status(404).send({ code: 'NOT_FOUND' });
      // Not in the match's command queue (fetches must not hold up draws): the shared
      // replay takes the logged events up to the match's current seq, so log and state
      // still belong together.
      const m = await deps.engine.runner.current(id);
      const entry = await views.entryFor(m);
      const since = Math.max(
        0,
        Math.min(entry.replay.length, Number(request.query.since ?? 0) || 0),
      );
      // The recap of the royale round just played, during the pause after it (D20).
      const recap = await views.recapFor(m, entry);
      const me = request.session?.accountId ?? null;
      const clock = deps.engine.clockFacts(m);
      const watch = watchQuery(request.query);
      // Built and serialized here after every wait, so the size and the building time (not the
      // waiting) are measured once.
      const started = Date.now();
      const body = JSON.stringify(liveView({ match: m, entry, me, since, recap, clock, watch }));
      deps.live?.built('fetch', Date.now() - started, body.length);
      return reply.type('application/json; charset=utf-8').send(body);
    },
  );
}

// A watching screen (D24): `follow` a player still in; `known=<round>:<name>,<name>` the
// cards it already holds for that round, so they are not sent again.
interface WatchParams {
  readonly follow?: string;
  readonly known?: string;
}

function watchQuery(q: WatchParams): WatchQuery {
  const [round = '', names = ''] = (q.known ?? '').split(':');
  const knownRound = /^\d{1,3}$/.test(round) ? Number(round) : null;
  const follow = q.follow !== undefined && q.follow.length <= 64 ? q.follow : null;
  return {
    follow,
    knownRound,
    known: names
      .split(',')
      .filter((n) => n.length > 0)
      .slice(0, 8),
  };
}

// "Show on the Seasonal Entertainment website": website mode only, off unless ticked.
const website = (deps: MatchRouteDeps, body: { showOnWebsite?: boolean | undefined }) =>
  deps.website && body.showOnWebsite === true;

// The fast test profile and the development tools' mark exist in development builds only;
// an organizer names a published preset (owner decision of 2026-11-21).
function createRefusal(
  request: FastifyRequest,
  deps: MatchRouteDeps,
  body: { testProfile?: unknown; devTools?: true | undefined; preset?: string | undefined },
): readonly [number, string] | null {
  if ((body.testProfile ?? body.devTools) !== undefined && !deps.dev)
    return [400, 'VALIDATION_FAILED'];
  const permissions = request.session?.permissions ?? [];
  if (
    body.preset === undefined &&
    !mayGoWithoutPreset(permissions, deps.dev, body.devTools === true)
  )
    return [403, 'PRESET_REQUIRED'];
  return null;
}

// A round is a test round when the website says "Coming soon" now, or when a host or an admin
// ticked "Test round" (K139; website mode only). A plain member's true is refused (403).
async function testRoundOf(
  request: FastifyRequest,
  deps: MatchRouteDeps,
  chosen: boolean | undefined,
): Promise<boolean | 'refused'> {
  if (!deps.website) return false;
  if (chosen === true && !maySetTestRound(request.session)) return 'refused';
  return chosen === true || (await deps.testersOnly?.current()) === true;
}

export function registerMatchRoutes(app: FastifyInstance, deps: MatchRouteDeps): void {
  registerMatchList(app, deps);
  app.post('/api/v1/matches', async (request, reply) => {
    const accountId = requirePermission(request, reply, 'match.create');
    if (accountId === null) return reply;
    const parsed = createBody.safeParse(request.body);
    if (!parsed.success) return reply.status(400).send({ code: 'VALIDATION_FAILED' });
    const maintenance = deps.maintenance();
    if (maintenance !== null && !maintenanceExempt(request)) {
      return reply.status(503).send({ code: 'MAINTENANCE', reason: maintenance.reason });
    }
    const refusal = createRefusal(request, deps, parsed.data);
    if (refusal !== null) return reply.status(refusal[0]).send({ code: refusal[1] });
    const testRound = await testRoundOf(request, deps, parsed.data.testRound);
    if (testRound === 'refused') return reply.status(403).send({ code: 'FORBIDDEN' });
    try {
      const input = presetInput(deps.presets, parsed.data, {
        ...toCreateInput(parsed.data),
        // A test round is never listed on the website (the engine keeps it off).
        showOnWebsite: website(deps, parsed.data),
        testRound,
      });
      if (input === 'invalid') return await reply.status(400).send({ code: 'VALIDATION_FAILED' });
      if (input === 'unavailable')
        return await reply.status(409).send({ code: 'PRESET_UNAVAILABLE' });
      const record = await deps.engine.create(input, accountId);
      return await reply.status(201).send({ code: record.code, id: record.id });
    } catch (error) {
      return sendEngineError(reply, error);
    }
  });
  app.get<{ Params: { code: string } }>('/api/v1/matches/:code', async (request, reply) => {
    const id = await matchIdByCode(deps.pool, request.params.code, mayTest(request.session));
    if (id === null) return reply.status(404).send({ code: 'NOT_FOUND' });
    const m = await deps.engine.runner.current(id);
    return matchSummary(m, request.session?.accountId ?? null, deps.engine.clockFacts(m));
  });
  registerStateRoute(app, deps);
  app.post<{ Params: { code: string } }>('/api/v1/matches/:code/join', async (request, reply) => {
    const accountId = requirePermission(request, reply, 'match.join');
    if (accountId === null) return reply;
    const id = await matchIdByCode(deps.pool, request.params.code, mayTest(request.session));
    if (id === null) return reply.status(404).send({ code: 'NOT_FOUND' });
    try {
      await deps.engine.join(id, accountId, true);
      return await reply.status(204).send();
    } catch (error) {
      return sendEngineError(reply, error);
    }
  });
  registerHostRoutes(app, deps);
  registerAwaySummary(app, deps);
}
