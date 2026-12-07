/**
 * @file   apps/web/src/game/drawTiming.ts
 * @module web/game
 * @brief  How long the ball machine's draw animation lasts (owner decision of 2026-12-05).
 *
 * Responsibility: pure functions, no clock and no DOM. The animation of one draw lasts at most
 *                 2.2 s and at most half the shortest gap between two draws of the match's
 *                 speed, so a draw never plays into the next one. The gap is the match's own
 *                 draw interval; an asynchronous match catches up one draw every
 *                 `ASYNC_CATCH_UP.intervalMs`, and a host who draws by hand has no fixed gap
 *                 (the cap alone). The animation only dresses a draw that is already visible to
 *                 play: nothing here delays the card's glow, the announcement or the speed
 *                 window (docs/spec/01-game-design.md §13); only the window's bar waits for the
 *                 ball to land (./CurrentBall, owner decision of 2026-12-07).
 * Depends on:     @sbr/contracts (ASYNC_CATCH_UP), ./liveTypes (type)
 * Used by:        ./ArenaBall
 * Spec:           docs/spec/01-game-design.md §13
 */
import { ASYNC_CATCH_UP } from '@sbr/contracts';

import type { MatchSummary } from './liveTypes.js';

// The longest the draw animation ever runs.
export const DRAW_ANIMATION_MAX_MS = 2_200;

// The animation's length for a shortest gap between draws (null: no fixed gap).
export function drawAnimationMs(shortestGapMs: number | null): number {
  if (shortestGapMs === null || !(shortestGapMs > 0)) return DRAW_ANIMATION_MAX_MS;
  return Math.min(DRAW_ANIMATION_MAX_MS, Math.floor(shortestGapMs / 2));
}

// The shortest gap between two draws of a match: its interval (live), the catch-up pace
// (asynchronous, which draws missed numbers in a burst), none when the host draws by hand.
export function shortestGapMs(
  settings: MatchSummary['settings'],
  mode: MatchSummary['mode'],
): number | null {
  if (settings.drawMode === 'host') return null;
  return mode === 'async'
    ? Math.min(settings.drawIntervalMs, ASYNC_CATCH_UP.intervalMs)
    : settings.drawIntervalMs;
}
