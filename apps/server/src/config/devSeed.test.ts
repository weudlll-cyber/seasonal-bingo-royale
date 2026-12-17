/**
 * @file   apps/server/src/config/devSeed.test.ts
 * @brief  The development seed makes a match's draws the same run after run; never outside SBR_DEV.
 *
 * Responsibility: two servers with the setting hand out the same seed and the same match ids (a
 *                 draw is derived from both); without it nothing is set; production refuses it.
 * Depends on:     vitest, ./devSeed, ./env
 * Spec:           docs/spec/12-testing-strategy.md §4
 */
import { describe, expect, it } from 'vitest';

import { matchRandomness } from './devSeed.js';
import { loadEnv } from './env.js';

const DB = { DATABASE_URL: 'postgres://u:p@localhost:1/db' };
const SEED = 'ab'.repeat(32);

describe('the development seed', () => {
  it('gives every server the same seed and the same match ids in order', () => {
    const run = () => {
      const fixed = matchRandomness(loadEnv({ ...DB, SBR_DEV: '1', SBR_DEV_SEED: SEED }));
      return [fixed.randomSeed?.(), fixed.randomId?.(), fixed.randomId?.()];
    };
    expect(run()).toEqual(run());
    const [seed, first, second] = run();
    expect(seed).toEqual(new Uint8Array(32).fill(0xab));
    expect(first).toBe('00000000-0000-4000-8000-000000000001');
    expect(second).toBe('00000000-0000-4000-8000-000000000002');
  });

  it('is not there without the setting', () => {
    expect(matchRandomness(loadEnv({ ...DB, SBR_DEV: '1' }))).toEqual({});
  });

  it('is refused without the development features', () => {
    expect(() => loadEnv({ ...DB, SBR_DEV_SEED: SEED })).toThrow(/SBR_DEV_SEED/);
  });
});
