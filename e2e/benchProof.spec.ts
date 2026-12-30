/**
 * @file   e2e/benchProof.spec.ts
 * @module e2e
 * @brief  The screen bench's proof: a recorded screen is drawn as the live one is, pixel for pixel (K319).
 *
 * Responsibility: for the arena (a match held after three draws) and the final result (a match played to its
 *                 end), in the owner's two windows (1279x663 at 1.5, 412x915 at 2.625): read the screen from
 *                 the live page as the played match's recorder does (./playScreens), check it with the kit's
 *                 `parseRecording`, then take the live screen and the bench's drawing of the recording with the
 *                 kit's `capture` (the same clock, seed and stillness) and read that the two pictures are the
 *                 same bytes. The pictures stay in `SBR_BENCH_OUT` (else `~/sbr-review/bench-proof`) with the
 *                 recordings, one folder per screen: `live-<screen>__<window>__light.png` against
 *                 `bench-<screen>__<window>__light.png`. The bench is taken first: with the live screen first
 *                 the emblem was resampled differently (1555 pixels, wide window). Runs only with
 *                 SBR_BENCH=1. Chromium only (the bench's pictures are the kit's).
 * Depends on:     @playwright/test, @seasonal/kit/testing, ./playScreens, ./realGame
 * Spec:           kit HANDBOOK "The screen bench"; docs/concepts/played-match.md "The screens it records"
 */
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

import { expect, test, type Browser, type Page } from '@playwright/test';
import {
  capture,
  parseRecording,
  type CaptureScreen,
  type Recording,
  type Size,
} from '@seasonal/kit/testing';

import { SCREENS } from './playScreens.js';
import {
  closeContexts,
  drawNext,
  fillAndStart,
  hostMatch,
  joinFromLobby,
  signIn,
  stopMatch,
  SHORTEST_TIMED_SEC,
} from './realGame.js';

const OUT = process.env['SBR_BENCH_OUT'] ?? join(homedir(), 'sbr-review', 'bench-proof');
// The owner's two windows for this proof: the laptop at 150 % and a phone.
const WINDOWS: readonly Size[] = [
  { width: 1279, height: 663, scale: 1.5 },
  { width: 412, height: 915, scale: 2.625 },
];

test.beforeEach(({ browserName }) => {
  test.skip(browserName !== 'chromium', 'the kit takes its pictures in Chromium');
});
test.afterEach(async ({ browser }) => {
  await closeContexts(browser);
});

// The live screen, opened as a reload does: its draws are the screen's own, not arriving.
const liveScreen = (screen: string, code: string): CaptureScreen => ({
  name: `live-${screen}`,
  open: async (page) => {
    await page.goto(`/#/match/${code}`);
    await page.reload();
    await expect(page.getByTestId('arena')).toBeVisible({ timeout: 20_000 });
  },
});

// The bench's drawing of the recording the page route serves.
const benchScreen = (screen: string): CaptureScreen => ({
  name: `bench-${screen}`,
  open: async (page) => {
    await page.goto('/bench.html?recording=/bench-recording.json');
    await expect(page.getByTestId('arena')).toBeVisible({ timeout: 20_000 });
  },
});

// What the played match's recorder would write for `screen` from the page now, checked as the bench checks it.
async function recordingOf(
  page: Page,
  screen: 'arena' | 'result',
  out: string,
): Promise<Recording> {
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

// Takes the live screen and the bench's drawing at both windows and reads that the bytes are the same.
async function proveBench(
  browser: Browser,
  code: string,
  screen: 'arena' | 'result',
): Promise<void> {
  // The kit wants every name once per folder: each proof starts its own folder empty.
  const out = join(OUT, screen);
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  const context = await browser.newContext({ reducedMotion: 'reduce' });
  const page = await context.newPage();
  await signIn(page, 'player-1');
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
    expect(bench?.equals(live ?? Buffer.alloc(0)), `${screen} at ${window}: bench = live`).toBe(
      true,
    );
  }
}

test('the arena: the bench draws the recording as the live screen', async ({ browser }) => {
  test.setTimeout(600_000);
  const host = await (await browser.newContext()).newPage();
  const player = await (await browser.newContext()).newPage();
  await signIn(host, 'host');
  await signIn(player, 'player-1');
  const code = await hostMatch(host, {
    title: 'Bench arena',
    gameType: 'classic',
    prizes: ['rows-1'],
    // The host draws: the match stands still after the third number, so the screen is the same twice.
    drawMode: 'host',
    missed: 'noAutoMark',
  });
  try {
    await joinFromLobby(player, code);
    await fillAndStart(host, 8);
    for (let i = 0; i < 3; i += 1) await drawNext(host);
    await proveBench(browser, code, 'arena');
  } finally {
    await stopMatch(host, code);
  }
});

test('the final result: the bench draws the recording as the live screen', async ({ browser }) => {
  test.setTimeout(900_000);
  const host = await (await browser.newContext()).newPage();
  const player = await (await browser.newContext()).newPage();
  await signIn(host, 'host');
  await signIn(player, 'player-1');
  const code = await hostMatch(host, {
    title: 'Bench result',
    gameType: 'classic',
    prizes: ['rows-1'],
    // Timed draws at the shortest gap, 60 players: the first row ends the match within ~35 numbers.
    drawMode: 'auto',
    intervalSec: SHORTEST_TIMED_SEC,
    missed: 'noAutoMark',
    maxPlayers: 60,
  });
  try {
    await joinFromLobby(player, code);
    await fillAndStart(host, 60);
    await expect(host.getByTestId('end-actions')).toBeVisible({ timeout: 300_000 });
    await proveBench(browser, code, 'result');
  } finally {
    await stopMatch(host, code);
  }
});
