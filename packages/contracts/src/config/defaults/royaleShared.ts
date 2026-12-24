/**
 * @file   packages/contracts/src/config/defaults/royaleShared.ts
 * @module contracts/config/defaults
 * @brief  What the two royale defaults, realtime and async, have in common.
 *
 * Responsibility: the royale's draw intervals, lobby windows, three stages, jackpot and season
 *                 completion (01 §7, §11). The two files differ only in mode, quiet hours and
 *                 marking mode.
 * Depends on:     ./common
 * Used by:        ./royaleRealtime.ts, ./royaleAsync.ts
 * Spec:           docs/spec/01-game-design.md §7, §11
 */
import { DEFAULT_LOBBY_SHAPE } from './common.js';

// The shortest interval for the 3 s window (D12, 2026-12-08): landing + window + 0.3 s.
export const ROYALE_DRAW_INTERVALS = Object.freeze({
  intervalMsRealtime: 5_500,
  intervalMsAsync: 15 * 60_000,
});

export const ROYALE_LOBBY = Object.freeze({
  ...DEFAULT_LOBBY_SHAPE,
  openMsRealtime: 10 * 60_000,
  openMsAsync: 24 * 60 * 60_000,
});

export const ROYALE_STAGES = Object.freeze([
  {
    kind: 'qualification',
    rounds: 2,
    roundEnd: { kind: 'drawCount', draws: 40 },
    cut: { keep: 'percent', value: 50, minSurvivors: 2 },
    cutTiming: 'afterStage',
    scoreCarry: { kind: 'keep' },
    stageMultiplier: 1,
    activePatterns: ['rows-1', 'columns-1', 'oneDiagonal', 'fourCorners'],
  },
  {
    kind: 'elimination',
    rounds: 2,
    roundEnd: { kind: 'drawCount', draws: 35 },
    cut: { keep: 'percent', value: 50, minSurvivors: 2 },
    cutTiming: 'afterEachRound',
    scoreCarry: { kind: 'keep' },
    stageMultiplier: 1,
    activePatterns: ['rows-1', 'columns-1', 'oneDiagonal', 'bothDiagonals', 'fourCorners'],
  },
  {
    kind: 'final',
    rounds: 1,
    roundEnd: { kind: 'firstFullHouse' },
    scoreCarry: { kind: 'reset' },
    stageMultiplier: 1,
    activePatterns: ['fullCard'],
  },
]);

export const ROYALE_JACKPOT = Object.freeze({ base: 1_000, growthPerRound: 250, rollover: false });

export const ROYALE_SEASON_COMPLETE = Object.freeze({ points: 300, effect: { type: 'none' } });
