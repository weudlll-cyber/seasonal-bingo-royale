/**
 * @file   e2e/benchProve.ts
 * @module e2e
 * @brief  The screen bench's proof, one screen at a time: the recorded screen against the live one (K319).
 *
 * Responsibility: `proveBench(browser, code, screen, who)` reads `screen` from the live page as the played match's
 *                 recorder does (./playScreens), checks it with the kit's `parseRecording`, then takes the bench's
 *                 drawing of the recording and the live screen with the kit's `capture` (the same clock, seed and
 *                 stillness) in the owner's two windows (1279x663 at 1.5, 412x915 at 2.625) and reads that the
 *                 two pictures are the same bytes: no tolerance. The pictures stay in `SBR_BENCH_OUT` (else
 *                 `~/sbr-review/bench-proof`) with the recording, one folder per screen: `live-<screen>__<window>__light.png`
 *                 against `bench-<screen>__<window>__light.png`. The bench is taken first: with the live screen first
 *                 the emblem was resampled differently (1555 pixels, wide window; a kit finding, BACKLOG).
 * Depends on:     @playwright/test, @seasonal/kit/testing, ./playScreens, ./realGame
 * Used by:        ./benchProof.spec
 * Spec:           kit HANDBOOK "The screen bench"; docs/concepts/played-match.md "The screens it records"
 */
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

import { expect, type Browser, type Page } from '@playwright/test';
import {
  capture,
  parseRecording,
  type CaptureScreen,
  type Recording,
  type Size,
} from '@seasonal/kit/testing';

import { SCREENS, type MatchScreen } from './playScreens.js';
import { signIn, type Who } from './realGame.js';

const OUT = process.env['SBR_BENCH_OUT'] ?? join(homedir(), 'sbr-review', 'bench-proof');
// The owner's two windows for this proof: the laptop at 150 % and a phone.
const WINDOWS: readonly Size[] = [
  { width: 1279, height: 663, scale: 1.5 },
  { width: 412, height: 915, scale: 2.625 },
];

// What each screen shows once it is drawn (the page's own test id).
const READY: Readonly<Record<MatchScreen, string>> = {
  waiting: 'waiting-room',
  cancelled: 'match-cancelled',
  arena: 'arena',
  spectator: 'arena',
  interlude: 'arena',
  result: 'arena',
};

// The live screen, opened as a reload does: its draws are the screen's own, not arriving.
const liveScreen = (screen: MatchScreen, code: string): CaptureScreen => ({
  name: `live-${screen}`,
  open: async (page) => {
    await page.goto(`/#/match/${code}`);
    await page.reload();
    await expect(page.getByTestId(READY[screen])).toBeVisible({ timeout: 20_000 });
  },
});

// The bench's drawing of the recording the page route serves.
const benchScreen = (screen: MatchScreen): CaptureScreen => ({
  name: `bench-${screen}`,
  open: async (page) => {
    await page.goto('/bench.html?recording=/bench-recording.json');
    await expect(page.getByTestId(READY[screen])).toBeVisible({ timeout: 20_000 });
  },
});

// What the played match's recorder would write for `screen` from the page now, checked as the bench checks it.
async function recordingOf(page: Page, screen: MatchScreen, out: string): Promise<Recording> {
  const read = await SCREENS.screens[screen]?.(page);
  expect(read, `the page shows the screen "${screen}"`).toBeDefined();
  const recording = parseRecording({
    version: 1,
    screen,
    props: read?.props,
    state: read?.state ?? {},
  });
  writeFileSync(join(out, `${screen}.json`), JSON.stringify(recording, null, 2), {
    encoding: 'utf-8',
  });
  return recording;
}

// Takes the live screen (as `who` sees it) and the bench's drawing at both windows and reads that the bytes are the same.
export async function proveBench(
  browser: Browser,
  code: string,
  screen: MatchScreen,
  who: Who = 'player-1',
): Promise<void> {
  // The kit wants every name once per folder: each proof starts its own folder empty.
  const out = join(OUT, screen);
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  const context = await browser.newContext({ reducedMotion: 'reduce' });
  const page = await context.newPage();
  await signIn(page, who);
  await liveScreen(screen, code).open(page);
  const recording = await recordingOf(page, screen, out);
  // By the path alone: the bench page's own address ends in the same name.
  await page.route(
    (url) => url.pathname === '/bench-recording.json',
    (route) => route.fulfill({ json: recording }),
  );
  const taken = await capture(page, [benchScreen(screen), liveScreen(screen, code)], {
    out,
    sizes: WINDOWS,
    schemes: ['light'],
  });
  expect(taken.filter((t) => t.notComparable !== undefined)).toEqual([]);
  for (const size of WINDOWS) {
    const window = `${String(size.width)}x${String(size.height)}@${String(size.scale ?? 1)}`;
    const pair = ['live', 'bench'].map((side) =>
      taken.find((t) => t.screen === `${side}-${screen}` && t.size === window),
    );
    expect(
      pair.every((p) => p !== undefined),
      `both pictures at ${window}`,
    ).toBe(true);
    const [live, bench] = pair.map((p) => readFileSync(join(out, p?.file ?? '')));
    // Soft: each window says its own result.
    expect
      .soft(bench?.equals(live ?? Buffer.alloc(0)), `${screen} at ${window}: bench = live`)
      .toBe(true);
  }
}
