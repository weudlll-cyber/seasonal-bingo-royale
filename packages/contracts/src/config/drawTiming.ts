/**
 * @file   packages/contracts/src/config/drawTiming.ts
 * @module contracts/config
 * @brief  How long a draw's ball takes to land, and so when its speed window opens (01 §6, §13).
 *
 * Responsibility: pure functions, no clock. The ball machine's animation of one draw lasts at most
 *                 2.2 s and at most half the shortest gap between two draws of the match's speed,
 *                 so a draw never plays into the next one (owner decision of 2026-12-05). The gap
 *                 is the match's own draw interval; an asynchronous match catches up one draw every
 *                 `ASYNC_CATCH_UP.intervalMs`, and a host who draws by hand has no fixed gap (the
 *                 cap alone). The speed window opens when the ball has landed and is visible
 *                 (owner decision of 2026-12-07): `landingMs` after the draw, for the server (the
 *                 window, the missed-number delay, the next draw) and the screens (the glow, the
 *                 tap, the announcement, the bar) alike. Derived from the match's settings at the
 *                 moment, never stored.
 * Depends on:     ./defaults/asyncCatchUp
 * Used by:        ../index; @sbr/application (match flow, taps); @sbr/web (the arena)
 * Spec:           docs/spec/01-game-design.md §6, §13
 */
import { ASYNC_CATCH_UP } from './defaults/asyncCatchUp.js';

// The longest the draw animation ever runs.
export const DRAW_ANIMATION_MAX_MS = 2_200;

// What the timing reads of a match: how draws come, and whether it is played live or over days.
export interface DrawPace {
  readonly drawMode: 'auto' | 'host';
  readonly drawIntervalMs: number;
}
export type PlayMode = 'realtime' | 'async';

// The animation's length for a shortest gap between draws (null: no fixed gap).
export function drawAnimationMs(shortestGapMs: number | null): number {
  if (shortestGapMs === null || !(shortestGapMs > 0)) return DRAW_ANIMATION_MAX_MS;
  return Math.min(DRAW_ANIMATION_MAX_MS, Math.floor(shortestGapMs / 2));
}

// The shortest gap between two draws of a match: its interval (live), the catch-up pace
// (asynchronous, which draws missed numbers in a burst), none when the host draws by hand.
export function shortestGapMs(pace: DrawPace, mode: PlayMode): number | null {
  if (pace.drawMode === 'host') return null;
  return mode === 'async'
    ? Math.min(pace.drawIntervalMs, ASYNC_CATCH_UP.intervalMs)
    : pace.drawIntervalMs;
}

// How long after its draw a ball has landed: the speed window and the missed-number delay start
// then, the number glows and may be tapped then.
export function landingMs(pace: DrawPace, mode: PlayMode): number {
  return drawAnimationMs(shortestGapMs(pace, mode));
}
