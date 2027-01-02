/**
 * @file   e2e/benchBaseline.spec.ts
 * @module e2e
 * @brief  The baseline: the bench's pictures of every screen, in every window, scheme and text size (K319).
 *
 * Responsibility: draws each checked-in recording (apps/web/src/bench/recordings) on the bench page in the owner's windows
 *                 (1279x663 and 1280x630 at 1.5, 1920x1200, 412x915 at 2.625, 390x844 at 3), light and dark, at a root font of 16 px (the
 *                 kit's `capture`) and of 32 px (the same take by hand: `capture` sets 16 px), into `SBR_BASELINE_OUT`
 *                 (else `~/sbr-review/baseline`) as `bench-<screen>[-32px]__<window>__<scheme>.png`. Every picture is taken
 *                 twice and must be the same bytes, as `capture` does. No match is played: a later run is compared with
 *                 this one by the kit's `compareTakes` (docs/HOW-TO-CHECK.md "The baseline"). Runs only with SBR_BASELINE=1.
 * Depends on:     @playwright/test, @seasonal/kit/testing, ./benchScreens
 * Spec:           kit HANDBOOK "The screen bench"; docs/HOW-TO-CHECK.md "The baseline"
 */
import { mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { expect, test, type Page } from '@playwright/test';
import {
  capture,
  ROOT_FONT_EVENT,
  setTheme,
  type Size,
  type TakeEntry,
  type Theme,
} from '@seasonal/kit/testing';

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

const windowName = (size: Size): string =>
  `${String(size.width)}x${String(size.height)}${size.scale === undefined ? '' : `@${String(size.scale)}`}`;

// The window's size at its pixel ratio (Playwright's `setViewportSize` puts the context's ratio back, so the ratio is set
// after it, by the protocol, as `capture` does).
async function resize(page: Page, size: Size): Promise<void> {
  await page.setViewportSize({ width: size.width, height: size.height });
  const session = await page.context().newCDPSession(page);
  await session.send('Emulation.setDeviceMetricsOverride', {
    width: size.width,
    height: size.height,
    deviceScaleFactor: size.scale ?? 1,
    mobile: false,
  });
}

const picture = (page: Page): Promise<Buffer> =>
  page.screenshot({
    caret: 'hide',
    animations: 'disabled',
    mask: [page.locator('[data-sk-volatile]')],
    maskColor: '#ff00ff',
  });

// One picture at the big root font: the page is opened, told the font as the browser's own setting tells it, themed and
// settled, and taken twice.
interface Shot {
  readonly screen: MatchScreen;
  readonly size: Size;
  readonly scheme: Theme;
}

async function takeBig(
  page: Page,
  folder: string,
  { screen, size, scheme }: Shot,
): Promise<TakeEntry> {
  await resize(page, size);
  await benchScreen(screen, screen).open(page);
  await page.evaluate(
    ([event, font]) => {
      document.documentElement.style.fontSize = `${String(font)}px`;
      document.dispatchEvent(new CustomEvent(event, { detail: { fontSize: font } }));
    },
    [ROOT_FONT_EVENT, BIG_FONT] as const,
  );
  await setTheme(page, scheme);
  const decoded = (): Promise<unknown> =>
    page.evaluate(() =>
      Promise.all([...document.images].map((i) => i.decode().catch(() => undefined))),
    );
  await decoded();
  const first = await picture(page);
  await decoded();
  const second = await picture(page);
  expect(
    second.equals(first),
    `${screen} ${windowName(size)} ${scheme} ${String(BIG_FONT)} px: still`,
  ).toBe(true);
  const file = `bench-${screen}-${String(BIG_FONT)}px__${windowName(size)}__${scheme}.png`;
  writeFileSync(join(folder, file), first);
  return {
    screen: `bench-${screen}-${String(BIG_FONT)}px`,
    size: windowName(size),
    scheme,
    mode: 'alone',
    file,
  };
}

test('the baseline at a root font of 16 px', async ({ page }) => {
  test.setTimeout(900_000);
  const folder = join(OUT, 'font-16');
  rmSync(folder, { recursive: true, force: true });
  mkdirSync(folder, { recursive: true });
  const taken = await capture(
    page,
    SCREENS.map((screen) => benchScreen(screen, screen)),
    { out: folder, sizes: WINDOWS, schemes: SCHEMES },
  );
  expect(taken.filter((t) => t.notComparable !== undefined)).toEqual([]);
  expect(taken).toHaveLength(SCREENS.length * WINDOWS.length * SCHEMES.length);
});

test('the baseline at a root font of 32 px', async ({ page }) => {
  test.setTimeout(900_000);
  const folder = join(OUT, 'font-32');
  rmSync(folder, { recursive: true, force: true });
  mkdirSync(folder, { recursive: true });
  const taken: TakeEntry[] = [];
  for (const screen of SCREENS) {
    for (const size of WINDOWS) {
      for (const scheme of SCHEMES)
        taken.push(await takeBig(page, folder, { screen, size, scheme }));
    }
  }
  // The same list `capture` writes, so the kit's `compareTakes` reads this folder as it reads the other.
  writeFileSync(join(folder, 'take.json'), JSON.stringify(taken, null, 2));
});
