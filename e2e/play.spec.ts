/**
 * @file   e2e/play.spec.ts
 * @module e2e
 * @brief  The played match: Bingo's demo match in every role and window, watched to its end.
 *
 * Responsibility: the play script of the kit's sk-play (K172). Four roles: the host's console, a
 *                 player in (dev-player-1, marked by the server), a player out (the caller of the
 *                 demo match, who taps nothing, is cut and watches four cards) and a spectator
 *                 (dev-player-3). The host presses the demo button of "Test a match"; every role's
 *                 page in every window then opens the match. The phases are the lobby, the
 *                 qualification, the pause, the elimination, the final and the result. The windows
 *                 are the kit's (the day's, or `SK_PLAY_SET`); the pictures go to `SK_PLAY_OUT`, else
 *                 Bingo's own folder.
 *                 The kit compares with the branch's last run and fails on a NEW finding only.
 * Depends on:     @playwright/test, @seasonal/kit/testing, ./acceptance/arenaMotion,
 *                 ./acceptance/kitSweepParts, ./devStack, ./realGame
 * Used by:        ./play.config.ts
 * Spec:           docs/concepts/played-match.md
 */
import { homedir } from 'node:os';
import path from 'node:path';

import { expect, test, type Page } from '@playwright/test';
import { playMatch, type PlayRole, type PlayScript } from '@seasonal/kit/testing';

import { ARENA_MOTION } from './acceptance/arenaMotion.js';
import { TEXT_SIZES } from './acceptance/kitSweepParts.js';
import { CLIENT_URL } from './devStack.js';
import { signIn, type Who } from './realGame.js';

// Every page of every window by its role: the kit hands `start` only the first window's.
const pages = new Map<string, Page[]>();
let code = '';

const role = (name: string, who: Who): PlayRole => ({
  name,
  async open(page) {
    await signIn(page, who);
    pages.set(name, [...(pages.get(name) ?? []), page]);
  },
});

// The demo button, then everyone to the match: the host to its console.
async function startDemo(host: Page): Promise<void> {
  await host.goto('/#/quicktest');
  await host.getByTestId('choose-demo').click();
  await host.waitForURL(/#\/match\//);
  code = host.url().split('/').at(-1) ?? '';
  const opened = [...pages].flatMap(([name, list]) =>
    list.map((page) => page.goto(`/#/${name === 'host' ? 'host' : 'match'}/${code}`)),
  );
  await Promise.all(opened);
}

// The phase as the spectator's screen and the match's summary tell it.
async function phaseOn(spectator: Page): Promise<string> {
  if (code === '') return 'lobby';
  const summary = await spectator.request.get(`/api/v1/matches/${code}`);
  const { status } = (await summary.json()) as { status: string };
  if (status === 'finished') return 'result';
  if (await spectator.getByTestId('interlude').first().isVisible()) return 'pause';
  const head = await spectator.locator('.match-head').allInnerTexts();
  return /stage \d+ \((\w+)\)/.exec(head.join(' '))?.[1] ?? 'lobby';
}

const script: PlayScript = {
  game: 'bingo',
  roles: [
    role('host', 'host'),
    role('player', 'player-1'),
    role('out', 'host'),
    role('spectator', 'player-3'),
  ],
  phases: ['lobby', 'qualification', 'pause', 'elimination', 'final', 'result'],
  start: async (first) => {
    const host = first['host'];
    if (host === undefined) throw new Error('the script has no host page');
    // Nothing is measured on a server that is not this working tree's build (2026-12-14).
    const answer = await host.request.get(`${CLIENT_URL}/build.json`);
    const badge: unknown = await answer.json();
    expect(badge).toEqual({ game: 'bingo', commit: process.env['SBR_BUILD_COMMIT'] });
    await startDemo(host);
  },
  phase: async (first) => {
    const spectator = first['spectator'];
    return spectator === undefined ? 'lobby' : phaseOn(spectator);
  },
  // What Bingo's sweep declares too: its own text sizes and its intended motion.
  declared: { intendedTextSizes: TEXT_SIZES, intendedMotion: ARENA_MOTION },
};

test('the demo match, played and watched', async ({ browser }) => {
  const { folder, findings } = await playMatch(browser, script, {
    context: { baseURL: CLIENT_URL },
    // Bingo's own folder (owner decision of 2026-12-14).
    out: process.env['SK_PLAY_OUT'] ?? path.join(homedir(), 'sbr-review', 'play-latest'),
    // The demo match's length is chance's and the machine's: past the kit's 900 s it ran on and the
    // result was never looked at (played match of 2026-12-13).
    timing: { maxMs: 1_500_000 },
  });
  console.log(`played match: ${String(findings.length)} findings, pictures in ${folder}`);
  // A match that never started is a failure of the script, whatever it found.
  expect(code).not.toBe('');
});
