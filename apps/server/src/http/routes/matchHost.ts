/**
 * @file   apps/server/src/http/routes/matchHost.ts
 * @module server/http
 * @brief  Host routes of a match: start, draw next, draw mode, abort, bots; the mark fallback.
 *
 * Responsibility: only the match's creator with `match.manage` runs it (05 §2.3a, 06 §4.1), else
 *                 403 NOT_YOUR_MATCH: POST /start (10-second countdown; 409 MATCH_STARTING while it
 *                 runs, 503 MAINTENANCE with the reason, D22; not for the load check's host, 12
 *                 §5), /draw-next (D8, D13), /next-round (D14, D21), /draw-mode { mode, intervalMs
 *                 }, /auto-start { auto } (D16), /abort { reason }. Development builds add POST
 *                 /bots { upTo } and /dev-system-abort { reason } (D17). POST /marks { cardIndex,
 *                 cell } lets a player without a socket tap.
 * Depends on:     fastify, zod, ./matches, ./matchInput, @sbr/contracts
 * Used by:        ./matches
 * Spec:           docs/spec/05-api-design.md §2.3a; docs/spec/06-realtime-architecture.md §4.1;
 *                 docs/spec/11-admin-panel.md §3.2
 */
import { mayTest } from '../../auth/testers.js';
import { matchIdByCode } from '../../match/records.js';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { MatchNotFound } from '@sbr/application';
import { ASYNC_DRAW_INTERVAL_MS, LIMITS, START_COUNTDOWN_MS } from '@sbr/contracts';
import { z } from 'zod';

import type { MatchRouteDeps } from './matchRouteDeps.js';
import { maintenanceExempt, requirePermission } from './routeAccess.js';
import { sendEngineError } from './matchInput.js';

type CodeRequest = FastifyRequest<{ Params: { code: string } }>;

// The routes that take no body: whatever arrives is not read.
const NO_BODY = z.unknown();
const drawModeBody = z.object({
  mode: z.enum(['auto', 'host']),
  // Up to a day (async); the engine keeps it in the mode's range (01 §5, D12).
  intervalMs: z.number().int().min(1).max(ASYNC_DRAW_INTERVAL_MS.max).optional(),
});
const abortBody = z.object({ reason: z.string().trim().min(3).max(200) });
const autoStartBody = z.object({ auto: z.boolean() });
const websiteBody = z.object({ show: z.boolean() });
const botsBody = z.object({
  upTo: z.number().int().min(LIMITS.players.min).max(LIMITS.players.max),
});
const markBody = z.object({
  cardIndex: z.number().int().min(0).max(3),
  cell: z.number().int().min(0).max(24),
});

// The match id when the caller created it and holds match.manage; otherwise answers.
async function hostedMatch(
  deps: MatchRouteDeps,
  request: CodeRequest,
  reply: FastifyReply,
): Promise<string | null> {
  const accountId = requirePermission(request, reply, 'match.manage');
  if (accountId === null) return null;
  const id = await matchIdByCode(deps.pool, request.params.code, mayTest(request.session));
  if (id === null) {
    await reply.status(404).send({ code: 'NOT_FOUND' });
    return null;
  }
  const m = await deps.engine.runner.current(id);
  if (m.record.createdBy !== accountId) {
    await reply.status(403).send({ code: 'NOT_YOUR_MATCH' });
    return null;
  }
  return id;
}

// One place validates the body (400 VALIDATION_FAILED) after the host check; routes without a
// body take NO_BODY.
function hostRoute(app: FastifyInstance, deps: MatchRouteDeps) {
  return <S extends z.ZodType>(
    path: string,
    schema: S,
    run: (id: string, body: z.infer<S>, request: CodeRequest) => Promise<unknown>,
  ) => {
    app.post<{ Params: { code: string } }>(path, async (request, reply) => {
      const id = await hostedMatch(deps, request, reply);
      if (id === null) return reply;
      const input = schema.safeParse(request.body);
      if (!input.success) return reply.status(400).send({ code: 'VALIDATION_FAILED' });
      try {
        const body = await run(id, input.data, request);
        return await reply.status(200).send(body ?? {});
      } catch (error) {
        return sendEngineError(reply, error);
      }
    });
  };
}

export function registerHostRoutes(app: FastifyInstance, deps: MatchRouteDeps): void {
  const host = hostRoute(app, deps);
  // Refused while maintenance is on (D22) or while the countdown runs (MATCH_STARTING).
  host('/api/v1/matches/:code/start', NO_BODY, async (id, _body, request) => ({
    startsAt: await deps.engine.start(id, START_COUNTDOWN_MS, maintenanceExempt(request)),
  }));
  host('/api/v1/matches/:code/draw-next', NO_BODY, (id) => deps.engine.drawNext(id));
  host('/api/v1/matches/:code/next-round', NO_BODY, (id) => deps.engine.startNextRound(id));
  host('/api/v1/matches/:code/draw-mode', drawModeBody, async (id, body) => {
    const record = await deps.engine.setDrawControl(id, body.mode, body.intervalMs);
    return { settings: record.settings };
  });
  // "Start automatically at the start time" on or off, until the match starts (D16).
  host('/api/v1/matches/:code/auto-start', autoStartBody, async (id, body) => {
    const record = await deps.engine.setAutoStart(id, body.auto);
    return { settings: record.settings };
  });
  // "Show on the Seasonal Entertainment website" while the sign-up is open (D50, website mode).
  host('/api/v1/matches/:code/website', websiteBody, async (id, body) => {
    if (!deps.website) throw new MatchNotFound(id);
    const record = await deps.engine.setShowOnWebsite(id, body.show);
    return { showOnWebsite: record.showOnWebsite };
  });
  host('/api/v1/matches/:code/abort', abortBody, (id, body) =>
    deps.engine.abort(id, body.reason, 'host'),
  );
  // Development only: fill the lobby with bots so the host can try a match alone, and end
  // a match as the system would, so its end page can be seen (D17).
  if (deps.dev) {
    host('/api/v1/matches/:code/dev-system-abort', abortBody, (id, body) =>
      deps.engine.abort(id, body.reason, 'system'),
    );
    host('/api/v1/matches/:code/bots', botsBody, (id, body) =>
      deps.engine.fillWithBots(id, body.upTo),
    );
  }
  app.post<{ Params: { code: string } }>('/api/v1/matches/:code/marks', async (request, reply) => {
    const accountId = requirePermission(request, reply, 'match.join');
    if (accountId === null) return reply;
    const id = await matchIdByCode(deps.pool, request.params.code, mayTest(request.session));
    const body = markBody.safeParse(request.body);
    if (id === null || !body.success) return reply.status(400).send({ code: 'VALIDATION_FAILED' });
    const ok = await deps.engine.mark(id, accountId, body.data.cardIndex, body.data.cell);
    return reply.status(ok ? 200 : 422).send(ok ? {} : { code: 'MARK_REJECTED' });
  });
}
