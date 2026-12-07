/**
 * @file   apps/web/src/game/lobbyOrder.test.ts
 * @module web/game
 * @brief  The lobby's order: running, open, upcoming, then finished and cancelled apart.
 *
 * Responsibility: the groups and the order inside them (owner decision of 2026-12-06).
 * Depends on:     vitest, ./lobbyOrder, ../test/matchFixture
 * Spec:           docs/spec/01-game-design.md §13
 */
import { describe, expect, it } from 'vitest';

import { matchSummary } from '../test/matchFixture.js';
import type { MatchSummary } from './liveTypes.js';
import { orderLobby } from './lobbyOrder.js';

const NOW = 1_000_000;

function entry(code: string, over: Partial<MatchSummary>): MatchSummary {
  return matchSummary({ id: code, code, ...over });
}

function at(time: number): Partial<MatchSummary> {
  const base = matchSummary({}).settings;
  return {
    status: 'lobby',
    settings: { ...base, startRule: { kind: 'at', at: time, auto: true } },
  };
}

describe('orderLobby', () => {
  it('puts running first, open next, upcoming after, the over ones apart and last', () => {
    // The server's order: newest first.
    const list = [
      entry('DONE1', { status: 'finished' }),
      entry('SOON1', at(NOW + 60_000)),
      entry('OPEN1', { status: 'lobby' }),
      entry('RUN1', { status: 'running' }),
      entry('CANC1', { status: 'aborted' }),
    ];
    const { open, done } = orderLobby(list, NOW);
    expect(open.map((m) => m.code)).toEqual(['RUN1', 'OPEN1', 'SOON1']);
    expect(done.map((m) => m.code)).toEqual(['DONE1', 'CANC1']);
  });

  it('orders upcoming matches by their start time and keeps the server order otherwise', () => {
    const list = [
      entry('LATE1', at(NOW + 90_000)),
      entry('EARLY', at(NOW + 30_000)),
      entry('OPENB', { status: 'lobby' }),
      entry('OPENA', { status: 'lobby' }),
    ];
    expect(orderLobby(list, NOW).open.map((m) => m.code)).toEqual([
      'OPENB',
      'OPENA',
      'EARLY',
      'LATE1',
    ]);
  });

  it('counts a start time that has passed as open', () => {
    const list = [entry('PAST1', at(NOW - 1)), entry('RUN1', { status: 'running' })];
    expect(orderLobby(list, NOW).open.map((m) => m.code)).toEqual(['RUN1', 'PAST1']);
  });
});
