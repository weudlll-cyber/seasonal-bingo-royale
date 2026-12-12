/**
 * @file   apps/server/src/dev/demoMatch.test.ts
 * @module server/dev
 * @brief  The demo match of the played-match proof: every seat for the hard cases (kit K171).
 *
 * Depends on:     vitest, @sbr/contracts, ../auth/displayName, ./demoMatch
 * Spec:           docs/concepts/played-match.md
 */
import { LIMITS } from '@sbr/contracts';
import { describe, expect, it, vi } from 'vitest';

import { DISPLAY_NAME } from '../auth/displayName.js';
import { DEMO_NAMES, DEMO_SEATS, startDemoMatch, type DemoDeps } from './demoMatch.js';

vi.mock('../auth/accounts.js', () => ({
  ensureDevAccount: (_pool: unknown, name: string) => Promise.resolve(`account-of-${name}`),
}));

function fakes() {
  const joins: [string, boolean, boolean][] = [];
  const engine = {
    create: vi.fn(() => Promise.resolve({ id: 'm1', code: 'DEMO01' })),
    join: vi.fn((_id: string, player: string, human: boolean, startsWhenFull: boolean) => {
      joins.push([player, human, startsWhenFull]);
      return Promise.resolve();
    }),
    start: vi.fn(() => Promise.resolve(0)),
  };
  return { engine, joins, deps: { engine, pool: {} } as unknown as DemoDeps };
}

describe('the demo match', () => {
  it('has distinct made-up names of the longest allowed length', () => {
    expect(new Set(DEMO_NAMES).size).toBe(DEMO_NAMES.length);
    for (const name of DEMO_NAMES) {
      expect(name).toHaveLength(LIMITS.displayName.max);
      expect(name).toMatch(DISPLAY_NAME);
    }
  });

  it('joins the caller as a person who taps nothing, the others as players who mark by themselves', async () => {
    const { joins, deps } = fakes();
    await startDemoMatch(deps, 'me');
    expect(joins[0]).toEqual(['me', true, false]);
    expect(joins.slice(1)).toEqual(DEMO_NAMES.map((name) => [`account-of-${name}`, false, false]));
  });

  it('keeps two seats free for the other roles and starts the match', async () => {
    const { engine, joins, deps } = fakes();
    await expect(startDemoMatch(deps, 'me')).resolves.toEqual({ code: 'DEMO01' });
    expect(joins).toHaveLength(DEMO_SEATS - 2);
    expect(engine.create).toHaveBeenCalledWith(
      expect.objectContaining({
        maxPlayers: DEMO_SEATS,
        missedNumbers: { kind: 'noAutoMark' },
        countsForLeaderboard: false,
        showOnWebsite: false,
      }),
      'me',
    );
    expect(engine.start).toHaveBeenCalledWith('m1', expect.any(Number));
  });
});
