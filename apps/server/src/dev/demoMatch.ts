/**
 * @file   apps/server/src/dev/demoMatch.ts
 * @module server/dev
 * @brief  Development-only demo match with the hard cases, for the played-match proof (kit K171).
 *
 * Responsibility: POST /api/v1/dev/demo-match makes a royale of its own short rules with timed
 *                 draws at the shortest interval and timed pauses, so it runs to its final result
 *                 by itself, and starts it. Every seat is taken: the caller joins as a person and
 *                 no number is marked for them (their row is last and pinned, they are cut and
 *                 then watch four cards); dev-player-1 and 28 made-up players with names of the
 *                 longest allowed length mark by themselves. The rules force the hard cases: many
 *                 draws before the first cut and a wide Winter shield, so someone is saved; five
 *                 patterns; a final. Nothing counts for the leaderboard and nothing is listed on
 *                 the website. The accounts are development accounts, made once and reused.
 * Depends on:     fastify, @sbr/application (types), @sbr/contracts, ../auth/accounts,
 *                 ../db/pool, ../http/routes/matches (requirePermission), ../http/routes/matchInput
 * Used by:        ../http/app (with SBR_DEV=1 only)
 * Spec:           docs/concepts/played-match.md; docs/spec/12-testing-strategy.md §8
 */
import type { MatchEngine } from '@sbr/application';
import {
  royaleRealtimeDefault,
  RulesetSchema,
  shortestDrawIntervalMs,
  START_COUNTDOWN_MS,
  type Ruleset,
} from '@sbr/contracts';
import type { FastifyInstance } from 'fastify';

import { ensureDevAccount } from '../auth/accounts.js';
import type { DbPool } from '../db/pool.js';
import { sendEngineError } from '../http/routes/matchInput.js';
import { requirePermission } from '../http/routes/routeAccess.js';

// Every seat of the demo match.
export const DEMO_SEATS = 30;

// The demo's own rules, built as a new object (the published defaults are never changed): one round
// a stage; 36 draws before the first cut, so the winter cell of most players is drawn; the Winter
// shield reaches 30 places below the cut, so whoever holds one is saved; five patterns in the
// elimination; the final ends at the first completed row.
export function demoRuleset(): { readonly name: string; readonly ruleset: Ruleset } {
  const [qualification, elimination] = royaleRealtimeDefault.stages ?? [];
  if (qualification === undefined || elimination === undefined) {
    throw new Error('royale default without its stages');
  }
  const ruleset = RulesetSchema.parse({
    ...royaleRealtimeDefault,
    seasons: {
      ...royaleRealtimeDefault.seasons,
      winter: { effect: { type: 'shield', rankMargin: 30, charges: 1 }, announce: true },
    },
    stages: [
      {
        ...qualification,
        rounds: 1,
        roundEnd: { kind: 'drawCount', draws: 36 },
        cut: { keep: 'percent', value: 70, minSurvivors: 2 },
      },
      { ...elimination, rounds: 1, roundEnd: { kind: 'drawCount', draws: 20 } },
      {
        kind: 'final',
        rounds: 1,
        roundEnd: { kind: 'firstBingo', graceDraws: 0 },
        scoreCarry: { kind: 'reset' },
        stageMultiplier: 1,
        activePatterns: ['rows-1'],
      },
    ],
  });
  return { name: 'royale-demo-test', ruleset };
}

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
  'Marigolda_Quillfeld',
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
  const rules = demoRuleset();
  const record = await deps.engine.create(
    {
      title: 'Demo match',
      gameType: 'royale',
      drawMode: 'auto',
      drawIntervalMs: shortestDrawIntervalMs(rules.ruleset.marking.speedWindowMs, null),
      missedNumbers: { kind: 'noAutoMark' },
      countsForLeaderboard: false,
      showOnWebsite: false,
      maxPlayers: DEMO_SEATS,
      roundPause: { kind: 'wait', ms: 10_000 },
      startRule: { kind: 'host' },
      ruleset: rules,
    },
    accountId,
  );
  await deps.engine.join(record.id, accountId, true, false);
  for (const name of ['dev-player-1', ...DEMO_NAMES]) {
    const player = await ensureDevAccount(deps.pool, name, []);
    await deps.engine.join(record.id, player, false, false);
  }
  await deps.engine.start(record.id, START_COUNTDOWN_MS);
  return { code: record.code };
}
