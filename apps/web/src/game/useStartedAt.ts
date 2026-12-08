/**
 * @file   apps/web/src/game/useStartedAt.ts
 * @module web/game
 * @brief  Starts a draw's CSS animations when the draw reached the page, not when it rendered.
 *
 * Responsibility: after the render that shows a new draw, the animations it started under `ref`
 *                 (the ball's flight, the speed-window bar and its wait, still pending: no start
 *                 time yet) get the draw's arrival as their start time on the document timeline
 *                 (the clock of performance.now()). A render that came late then plays them from
 *                 where they should already be, so the ball lands and the bar starts `landingMs`
 *                 after the draw arrived, as the server's window opens (01 §6; measured on
 *                 2026-12-08: renders up to a second late on a busy page). Animations that were
 *                 already running are left alone. No-op without the Web Animations API (tests).
 * Depends on:     react
 * Used by:        ./ArenaBall, ./CurrentBall
 * Spec:           docs/spec/01-game-design.md §6, §13
 */
import { useLayoutEffect, type RefObject } from 'react';

// `key` names the draw; `at` is its arrival (performance.now()), undefined for a draw that was
// already there (its bar runs from now, as before).
export function useStartedAt(
  ref: RefObject<Element | null>,
  key: string,
  at: number | undefined,
): void {
  useLayoutEffect(() => {
    const el = ref.current;
    if (at === undefined || el === null || typeof el.getAnimations !== 'function') return;
    for (const a of el.getAnimations({ subtree: true })) {
      // Only what this draw started and has not begun: never an animation already running.
      if (a.pending && a.startTime === null) a.startTime = at;
    }
  }, [ref, key, at]);
}
