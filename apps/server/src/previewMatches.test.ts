/**
 * @file   apps/server/src/previewMatches.test.ts
 * @brief  The preview's held matches (`pnpm preview-matches`).
 *
 * Responsibility: the tool holds every screen the owner tests (the waiting room, the round with
 *                 the "1", between rounds as player and as watcher, finished watched and played,
 *                 the own row in a long list, the running host console) on the fixed hardest data: each
 *                 has a maker, a title of the fixed data and a plain name.
 * Depends on:     vitest, e2e/previewMatches.ts
 * Spec:           docs/HOW-TO-CHECK.md "The preview (the production frame)"
 */
import { describe, expect, it } from 'vitest';

type Module = typeof import('../../../e2e/previewMatches.ts');

const load = (): Promise<Module> =>
  import(new URL('../../../e2e/previewMatches.ts', import.meta.url).href) as Promise<Module>;

describe('the preview matches', () => {
  it('holds the seven screens, each with a maker and a fixed title', async () => {
    const { HELD, MAKERS, PLAYERS } = await load();
    expect(HELD.map(([name]) => name)).toEqual([
      'waiting',
      'running',
      'togo',
      'playBetween',
      'watchBetween',
      'watchFinished',
      'playFinished',
    ]);
    expect(Object.keys(MAKERS).sort()).toEqual(HELD.map(([name]) => name).sort());
    expect(PLAYERS).toBe(30);
    for (const [, what, title] of HELD) {
      expect(what.length).toBeGreaterThan(0);
      expect(title.length).toBeLessThanOrEqual(60);
    }
  });
});
