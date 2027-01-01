/**
 * @file   apps/web/src/components/useRankMoves.ts
 * @module web
 * @brief  Who moved up in the standings since the draw before (owner decision of 2026-12-05).
 *
 * Responsibility: compares the standings' order on the render in which a new draw arrives with
 *                 the order the draw before left, and names those now ranked higher; the set
 *                 stays until the next draw. A name that was not in the list before (first
 *                 render, a joiner) did not move. Nothing is computed about scores: the order is
 *                 the server's, only compared here. `useRising` names which of them are sliding now
 *                 (the animation's length, never under reduced motion).
 * Depends on:     react, ../useReducedMotion
 * Used by:        ./Standings
 * Spec:           docs/spec/01-game-design.md §13
 */
import { useEffect, useRef, useState } from 'react';

import { useReducedMotion } from '../useReducedMotion.js';

interface Seen {
  readonly draws: number;
  readonly ranks: ReadonlyMap<string, number>;
  readonly moved: ReadonlySet<string>;
}

const NOBODY: ReadonlySet<string> = new Set();

export function useRankMoves(names: readonly string[], draws: number): ReadonlySet<string> {
  const seen = useRef<Seen>({ draws, ranks: rankOf(names), moved: NOBODY });
  if (seen.current.draws !== draws) {
    const before = seen.current.ranks;
    const now = rankOf(names);
    const moved = new Set<string>();
    for (const [name, rank] of now) {
      const was = before.get(name);
      if (was !== undefined && rank < was) moved.add(name);
    }
    seen.current = { draws, ranks: now, moved };
  }
  return seen.current.moved;
}

// How long a moved row slides and glows (../game/arenaStatus.css, look-glow).
const RISE_MS = 1_200;

// Which of the moved rows are sliding now, for the played match's frame sequences (kit K171): from
// the render that gives a row its class `is-moved` (the slide starts with the class, so the mark
// must be in the same commit, not one effect later), for the animation's length; never under
// reduced motion.
export function useRising(moved: ReadonlySet<string>): ReadonlySet<string> {
  const reduced = useReducedMotion();
  const [settled, setSettled] = useState(false);
  useEffect(() => {
    if (moved.size === 0 || reduced) return undefined;
    const done = window.setTimeout(() => {
      setSettled(true);
    }, RISE_MS);
    return () => {
      window.clearTimeout(done);
      setSettled(false);
    };
  }, [moved, reduced]);
  return reduced || settled ? NOBODY : moved;
}

function rankOf(names: readonly string[]): ReadonlyMap<string, number> {
  return new Map(names.map((name, i) => [name, i]));
}
