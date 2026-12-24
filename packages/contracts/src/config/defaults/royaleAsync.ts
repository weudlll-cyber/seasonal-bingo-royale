/**
 * @file   packages/contracts/src/config/defaults/royaleAsync.ts
 * @module contracts/config/defaults
 * @brief  Default published ruleset "royale-async": the royale on a slow cadence (01 §11).
 *
 * Responsibility: identical stages and seasons as the realtime default; only the draw
 *                 cadence, marking mode and lobby window change (01 §11). Everything else
 *                 lives in ./common.
 * Depends on:     ../ruleset, ./common
 * Used by:        apps/server seed, ./index
 * Spec:           docs/spec/01-game-design.md §11
 */
import { RulesetSchema, type Ruleset } from '../ruleset.js';
import { DEFAULT_GENERAL, DEFAULT_SCORING, DEFAULT_SEASONS } from './common.js';
import {
  ROYALE_DRAW_INTERVALS,
  ROYALE_JACKPOT,
  ROYALE_LOBBY,
  ROYALE_SEASON_COMPLETE,
  ROYALE_STAGES,
} from './royaleShared.js';

export const royaleAsyncDefault: Ruleset = RulesetSchema.parse({
  gameType: 'royale',
  mode: 'async',
  countsForLeaderboard: true,
  general: { ...DEFAULT_GENERAL },
  draws: {
    ...ROYALE_DRAW_INTERVALS,
    quietHours: { startHour: 0, endHour: 7 },
  },
  marking: { mode: 'auto', speedWindowMs: 3_000 },
  scoring: { ...DEFAULT_SCORING },
  seasons: { ...DEFAULT_SEASONS },
  lobby: { ...ROYALE_LOBBY },
  stages: ROYALE_STAGES,
  jackpot: ROYALE_JACKPOT,
  seasonComplete: ROYALE_SEASON_COMPLETE,
});
