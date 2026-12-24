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
 *                 already running are left alone, and so are animations on another timeline: a
 *                 scroll-driven one (the kit's fade of rows under "More below") has no absolute start
 *                 time, and setting one throws, which took the whole page down (2026-12-24).
 *                 No-op without the Web Animations API (tests).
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
      // Only what this draw started and has not begun, on the document's clock: never an animation
      // already running, never a scroll-driven one (its timeline has no absolute times).
      if (a.pending && a.startTime === null && a.timeline === el.ownerDocument.timeline) {
        a.startTime = at;
      }
    }
  }, [ref, key, at]);
}
