/**
 * @file   e2e/benchBaseline.spec.ts
 * @module e2e
 * @brief  The baseline: the bench's pictures of every screen, in every window, scheme and text size (K319).
 *
 * Responsibility: draws each checked-in recording (apps/web/src/bench/recordings) on the bench page in the owner's windows
 *                 (1279x663 and 1280x630 at 1.5, 1920x1200, 412x915 at 2.625, 390x844 at 3), light and dark, at a root font of 16 px (the
 *                 kit's `capture`) and of 32 px (`capture` with `rootFontPx`, K362), into `SBR_BASELINE_OUT`
 *                 (else `~/sbr-review/baseline`) as `bench-<screen>[-32px]__<window>__<scheme>.png`. Every picture is taken
 *                 twice and must be the same bytes, as `capture` does. No match is played: a later run is compared with
 *                 this one by the kit's `compareTakes` (docs/HOW-TO-CHECK.md "The baseline"). Runs only with SBR_BASELINE=1.
 * Depends on:     @playwright/test, @seasonal/kit/testing, ./benchScreens
 * Spec:           kit HANDBOOK "The screen bench"; docs/HOW-TO-CHECK.md "The baseline"
 */
import { mkdirSync, readdirSync, rmSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { expect, test, type Page } from '@playwright/test';
import { capture, type Size, type Theme } from '@seasonal/kit/testing';

import { benchScreen } from './benchScreens.js';
import type { MatchScreen } from './playScreens.js';

const OUT = process.env['SBR_BASELINE_OUT'] ?? join(homedir(), 'sbr-review', 'baseline');
const RECORDINGS = fileURLToPath(new URL('../apps/web/src/bench/recordings', import.meta.url));
// `SBR_BASELINE_SCREENS`: a comma list of screen names, for a re-check of one screen (empty, all).
const ONLY = (process.env['SBR_BASELINE_SCREENS'] ?? '').split(',').filter((n) => n !== '');
const SCREENS = readdirSync(RECORDINGS)
  .filter((f) => f.endsWith('.json'))
  .map((f) => f.replace(/\.json$/, '') as MatchScreen)
  .filter((name) => ONLY.length === 0 || ONLY.includes(name));
const WINDOWS: readonly Size[] = [
  { width: 1279, height: 663, scale: 1.5 },
  { width: 1280, height: 630, scale: 1.5 },
  { width: 1920, height: 1200 },
  { width: 412, height: 915, scale: 2.625 },
  { width: 390, height: 844, scale: 3 },
];
const SCHEMES: readonly Theme[] = ['light', 'dark'];
const BIG_FONT = 32;

// As the proof's page: nothing glides in, so a screen comes to rest (with motion on, the entrances never do).
test.use({ reducedMotion: 'reduce' });

test.beforeEach(({ browserName }) => {
  test.skip(browserName !== 'chromium', 'the kit takes its pictures in Chromium');
});

// One take of every screen in every window and scheme at `rootFontPx` (the kit's `capture` sets the root font and tells the
// page, K362). `suffix` names the big font's screens apart: `bench-<screen>-32px`.
async function takeAll(page: Page, font: { rootFontPx: number; suffix: string }): Promise<void> {
  const folder = join(OUT, `font-${String(font.rootFontPx)}`);
  rmSync(folder, { recursive: true, force: true });
  mkdirSync(folder, { recursive: true });
  const taken = await capture(
    page,
    SCREENS.map((screen) => ({
      ...benchScreen(screen, screen),
      name: `bench-${screen}${font.suffix}`,
    })),
    { out: folder, sizes: WINDOWS, schemes: SCHEMES, rootFontPx: font.rootFontPx },
  );
  expect(taken.filter((t) => t.notComparable !== undefined)).toEqual([]);
  expect(taken).toHaveLength(SCREENS.length * WINDOWS.length * SCHEMES.length);
}

test('the baseline at a root font of 16 px', async ({ page }) => {
  test.setTimeout(900_000);
  await takeAll(page, { rootFontPx: 16, suffix: '' });
});

test('the baseline at a root font of 32 px', async ({ page }) => {
  test.setTimeout(900_000);
  await takeAll(page, { rootFontPx: BIG_FONT, suffix: `-${String(BIG_FONT)}px` });
});
