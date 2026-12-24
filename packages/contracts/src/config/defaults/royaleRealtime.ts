/**
 * @file   packages/contracts/src/config/defaults/royaleRealtime.ts
 * @module contracts/config/defaults
 * @brief  Default published ruleset "royale-realtime": a 100-player royale on a 5-second cadence.
 *
 * Responsibility: the ruleset the install script publishes as version 1 for the realtime
 *                 royale game type (01 §7, §11; 04 §6). Admins clone it to build their own.
 * Depends on:     ../ruleset, ./common
 * Used by:        apps/server seed, admin ruleset library, ./index
 * Spec:           docs/spec/01-game-design.md §7, §11, docs/spec/04-database-design.md §6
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

export const royaleRealtimeDefault: Ruleset = RulesetSchema.parse({
  gameType: 'royale',
  mode: 'realtime',
  countsForLeaderboard: true,
  general: { ...DEFAULT_GENERAL },
  draws: {
    ...ROYALE_DRAW_INTERVALS,
    quietHours: null,
  },
  marking: { mode: 'manual', speedWindowMs: 3_000 },
  scoring: { ...DEFAULT_SCORING },
  seasons: { ...DEFAULT_SEASONS },
  lobby: { ...ROYALE_LOBBY },
  stages: ROYALE_STAGES,
  jackpot: ROYALE_JACKPOT,
  seasonComplete: ROYALE_SEASON_COMPLETE,
});
