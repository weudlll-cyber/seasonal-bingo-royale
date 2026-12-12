/**
 * @file   apps/server/src/dev/demoMatch.ts
 * @module server/dev
 * @brief  Development-only demo match with the hard cases, for the played-match proof (kit K171).
 *
 * Responsibility: POST /api/v1/dev/demo-match makes a royale with the fast test rules and timed
 *                 draws and pauses, so it runs to its final result by itself, and starts it. The
 *                 caller joins as a person and no number is marked for them: untouched, their row
 *                 is last and pinned, and they are cut and then watch. 27 made-up players with
 *                 names of the longest allowed length join and mark by themselves; two seats stay
 *                 free for further roles during the start countdown. Nothing counts for the
 *                 leaderboard and nothing is listed on the website. The accounts are development
 *                 accounts, made once and reused.
 * Depends on:     fastify, @sbr/application (types), @sbr/contracts, ../auth/accounts,
 *                 ../db/pool, ../http/routes/matches (requirePermission), ../http/routes/matchInput,
 *                 ./fastRulesets
 * Used by:        ../http/app (with SBR_DEV=1 only)
 * Spec:           docs/concepts/played-match.md; docs/spec/12-testing-strategy.md §8
 */
import type { MatchEngine } from '@sbr/application';
import { START_COUNTDOWN_MS } from '@sbr/contracts';
import type { FastifyInstance } from 'fastify';

import { ensureDevAccount } from '../auth/accounts.js';
import type { DbPool } from '../db/pool.js';
import { sendEngineError } from '../http/routes/matchInput.js';
import { requirePermission } from '../http/routes/matches.js';
import { fastRuleset } from './fastRulesets.js';

// Every seat of the demo match; two of them stay free for further roles.
export const DEMO_SEATS = 30;

// Made-up names, each as long as a display name may be (LIMITS.displayName.max, 24).
export const DEMO_NAMES: readonly string[] = [
  'Annabelle_Quillfeld',
  'Alexandra_Marbleton',
  'Cassandra_Thornwick',
  'Dominique_Ashbrooke',
  'Elisabeth_Larchwood',
  'Francesca_Copperton',
  'Gabriella_Fernleigh',
  'Henrietta_Quillfeld',
  'Josephine_Marbleton',
  'Katherine_Thornwick',
  'Magdalena_Ashbrooke',
  'Nathaniel_Larchwood',
  'Sebastian_Copperton',
  'Frederick_Fernleigh',
  'Cornelius_Quillfeld',
  'Seraphina_Marbleton',
  'Valentina_Thornwick',
  'Gwendolyn_Ashbrooke',
  'Anastasia_Larchwood',
  'Rosalinda_Copperton',
  'Guinevere_Fernleigh',
  'Philomena_Quillfeld',
  'Winnifred_Marbleton',
  'Christina_Thornwick',
  'Benedicta_Ashbrooke',
  'Friederik_Larchwood',
  'Rosamunde_Copperton',
].map((name) => `Demo_${name}`);

export interface DemoDeps {
  readonly pool: DbPool;
  readonly engine: MatchEngine;
}

export function registerDemoMatch(app: FastifyInstance, deps: DemoDeps): void {
  app.post('/api/v1/dev/demo-match', async (request, reply) => {
    const accountId = requirePermission(request, reply, 'match.manage');
    if (accountId === null) return reply;
    try {
      return await reply.status(201).send(await startDemoMatch(deps, accountId));
    } catch (error) {
      return sendEngineError(reply, error);
    }
  });
}

export async function startDemoMatch(
  deps: DemoDeps,
  accountId: string,
): Promise<{ readonly code: string }> {
  const record = await deps.engine.create(
    {
      title: 'Demo match',
      gameType: 'royale',
      drawMode: 'auto',
      missedNumbers: { kind: 'noAutoMark' },
      countsForLeaderboard: false,
      showOnWebsite: false,
      maxPlayers: DEMO_SEATS,
      roundPause: { kind: 'wait', ms: 10_000 },
      startRule: { kind: 'host' },
      ruleset: fastRuleset('royale') ?? undefined,
    },
    accountId,
  );
  await deps.engine.join(record.id, accountId, true, false);
  for (const name of DEMO_NAMES) {
    const player = await ensureDevAccount(deps.pool, name, []);
    await deps.engine.join(record.id, player, false, false);
  }
  await deps.engine.start(record.id, START_COUNTDOWN_MS);
  return { code: record.code };
}
