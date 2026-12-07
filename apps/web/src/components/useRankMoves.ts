/**
 * @file   apps/web/src/components/useRankMoves.ts
 * @module web
 * @brief  Who moved up in the standings since the draw before (owner decision of 2026-12-05).
 *
 * Responsibility: compares the standings' order on the render in which a new draw arrives with
 *                 the order the draw before left, and names those now ranked higher; the set
 *                 stays until the next draw. A name that was not in the list before (first
 *                 render, a joiner) did not move. Nothing is computed about scores: the order is
 *                 the server's, only compared here.
 * Depends on:     react
 * Used by:        ./Standings
 * Spec:           docs/spec/01-game-design.md §13
 */
import { useRef } from 'react';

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

function rankOf(names: readonly string[]): ReadonlyMap<string, number> {
  return new Map(names.map((name, i) => [name, i]));
}
