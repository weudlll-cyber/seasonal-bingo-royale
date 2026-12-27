/**
 * @file   packages/domain/test/replay.ts
 * @module domain/test
 * @brief  Replay an event list into a state, and the prize keys a classic test match ticks.
 *
 * Responsibility: `replay` folds events over the initial state (invariant 4: the replay is the
 *                 live state); `TICKED_PRIZES` is the ticked list of the classic test matches.
 * Depends on:     ../src/index
 * Used by:        the domain match and royale tests (test helper)
 * Spec:           docs/spec/12-testing-strategy.md §7
 */
import { createInitialMatchState, evolve, type DomainEvent } from '../src/index.js';

export function replay(events: readonly DomainEvent[]) {
  let state = createInitialMatchState();
  for (const ev of events) state = evolve(state, ev);
  return state;
}

export const TICKED_PRIZES = [
  'rows-1',
  'rows-2',
  'fourCorners',
  'oneDiagonal',
  'fullCard',
] as const;
