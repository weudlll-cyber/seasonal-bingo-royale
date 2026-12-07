/**
 * @file   apps/web/src/game/useDrawArrival.ts
 * @module web/game
 * @brief  Whether the newest draw plays the ball machine's animation (owner decision of 2026-12-05).
 *
 * Responsibility: tells the arena's ball, on the render in which a draw arrives, whether to dress
 *                 it with the drop-and-roll animation. It does not when the draw was already
 *                 there at mount (a reload, a late joiner), when a draw follows another within
 *                 the animation's own length (the ball goes straight to its final state), or
 *                 when motion is off. It only decides the dressing: the draw itself is visible
 *                 to play, to the card and to a screen reader at once.
 * Depends on:     react
 * Used by:        ./ArenaBall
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
