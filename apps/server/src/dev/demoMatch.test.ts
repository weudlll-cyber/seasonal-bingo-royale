/**
 * @file   apps/server/src/dev/demoMatch.test.ts
 * @module server/dev
 * @brief  The demo match of the played-match proof: every seat for the hard cases (kit K171).
 *
 * Depends on:     vitest, @sbr/contracts, ../auth/displayName, ./demoMatch
 * Spec:           docs/concepts/played-match.md
 */
import { LIMITS, shortestDrawIntervalMs } from '@sbr/contracts';
import { describe, expect, it, vi } from 'vitest';

import { DISPLAY_NAME } from '../auth/displayName.js';
import { DEMO_NAMES, DEMO_SEATS, demoRuleset, startDemoMatch, type DemoDeps } from './demoMatch.js';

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
    // dev-player-1 is the played match's "player in": a browser can sign in as that account.
    expect(joins.slice(1)).toEqual(
      ['dev-player-1', ...DEMO_NAMES].map((name) => [`account-of-${name}`, false, false]),
    );
  });

  it('takes every seat and starts the match at the shortest timed interval', async () => {
    const { engine, joins, deps } = fakes();
    await expect(startDemoMatch(deps, 'me')).resolves.toEqual({ code: 'DEMO01' });
    expect(joins).toHaveLength(DEMO_SEATS);
    expect(engine.create).toHaveBeenCalledWith(
      expect.objectContaining({ drawIntervalMs: shortestDrawIntervalMs(3_000, null) }),
      'me',
    );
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

  it('forces the hard cases in its ruleset: five patterns, a cut the Winter shield saves in, a final', () => {
    const { ruleset } = demoRuleset();
    const [qualification, elimination, final] = ruleset.stages ?? [];
    expect(elimination?.activePatterns).toHaveLength(5);
    expect(final?.kind).toBe('final');
    // Every player below the cut who holds a shield is saved, and the winter cell of most players
    // is drawn before the first cut (36 draws of 75).
    expect(ruleset.seasons.winter.effect).toEqual({ type: 'shield', rankMargin: 30, charges: 1 });
    expect(qualification?.roundEnd).toEqual({ kind: 'drawCount', draws: 36 });
    expect(qualification?.cut).toMatchObject({ keep: 'percent', value: 70 });
  });
});
