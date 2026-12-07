/**
 * @file   apps/web/src/game/useDrawArrival.ts
 * @module web/game
 * @brief  Whether the newest draw plays the ball machine's animation (owner decision of 2026-12-05).
 *
 * Responsibility: tells a live screen, on the render in which a draw arrives, whether the draw is
 *                 fresh: its ball is on its way (the drop-and-roll animation, the hold until the
 *                 landing, ./useLanding). It is not when the draw was already there at mount (a
 *                 reload, a late joiner), when a draw follows another within the animation's own
 *                 length (the ball goes straight to its final state), or when not `allowed` (the
 *                 round is over).
 * Depends on:     react
 * Used by:        ./useLanding
 * Spec:           docs/spec/01-game-design.md §13
 */
import { useRef } from 'react';

interface Seen {
  readonly count: number;
  readonly at: number;
  readonly animate: boolean;
}

export function useDrawArrival(count: number, animationMs: number, allowed: boolean): boolean {
  // At mount nothing has "just arrived": the clock starts far back so the next draw may play.
  const seen = useRef<Seen>({ count, at: Number.NEGATIVE_INFINITY, animate: false });
  if (seen.current.count !== count) {
    const now = Date.now();
    const fresh = count > seen.current.count && now - seen.current.at >= animationMs;
    seen.current = { count, at: now, animate: allowed && fresh };
  }
  return seen.current.animate;
}
