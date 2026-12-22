/**
 * @file   apps/server/src/sweepData.test.ts
 * @brief  The sweep's fixed data is the hardest there is (owner decision of 2026-12-17).
 *
 * Responsibility: every match title of the sweep is as long as a title may be, every website member's
 *                 name as long as a display name may be.
 * Depends on:     vitest, @sbr/contracts, e2e/acceptance/hardestData.ts
 * Spec:           docs/HOW-TO-CHECK.md "Fixed and random data"
 */
import { LIMITS } from '@sbr/contracts';
import { describe, expect, it } from 'vitest';

interface Data {
  readonly TITLES: Readonly<Record<string, string>>;
  readonly MEMBERS: readonly (readonly [number, string])[];
}

const data = (): Promise<Data> =>
  import(new URL('../../../e2e/acceptance/hardestData.ts', import.meta.url).href) as Promise<Data>;

describe("the sweep's fixed data", () => {
  it('has every title at the longest a title may be, each different', async () => {
    const titles = Object.values((await data()).TITLES);
    for (const title of titles) expect(title).toHaveLength(LIMITS.titleMaxLength);
    // A title is a whole sentence: the pictures must not show a word cut off by the data itself.
    for (const title of titles) expect(title).toMatch(/\.$/u);
    expect(new Set(titles).size).toBe(titles.length);
  });

  it('has every member name at the longest a display name may be', async () => {
    for (const [, name] of (await data()).MEMBERS) {
      expect(name).toHaveLength(LIMITS.displayName.max);
    }
  });
});
