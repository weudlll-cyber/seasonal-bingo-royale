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
 *                 the folder of the kit's entry in package.json. The kit reads that entry (game, port of
 *                 the client under test, folder) and checks the build badge itself.
 *                 The kit compares with the branch's last run and fails on a NEW finding only.
 *                 Two modes (`SBR_PLAY_MODE`, ./playMode): standalone, and inside the website, where the same
 *                 four roles are members of the website's stand-in and the demo match is asked of the
 *                 development route; the script is the same.
 * Depends on:     @playwright/test, @seasonal/kit/testing, ./acceptance/arenaMotion,
 *                 ./acceptance/kitSweepParts, ./playMode, ./playScreens
 * Used by:        ./play.config.ts
 * Spec:           docs/concepts/played-match.md
 */
import { expect, test, type Page } from '@playwright/test';
import { playMatch, type PlayRole, type PlayScript } from '@seasonal/kit/testing';

import { ARENA_MOTION } from './acceptance/arenaMotion.js';
import { TEXT_SIZES } from './acceptance/kitSweepParts.js';
import { startPlayMode, type PlayMode, type PlayWho } from './playMode.js';
import { SCREENS } from './playScreens.js';

// Every page of every window by its role: the kit hands `start` only the first window's.
const pages = new Map<string, Page[]>();
let code = '';

const role = (mode: PlayMode, name: string, who: PlayWho): PlayRole => ({
  name,
  async open(page) {
    await mode.signIn(page, who);
    pages.set(name, [...(pages.get(name) ?? []), page]);
  },
});

// The demo match (the mode starts it), then everyone to the match: the host to its console. The addresses are
// relative to the mode's base (standalone: the client's root, website: the game's path under the site).
async function startDemo(mode: PlayMode, host: Page): Promise<void> {
  code = await mode.startDemo(host);
  const opened = [...pages].flatMap(([name, list]) =>
    list.map((page) => page.goto(`#/${name === 'host' ? 'host' : 'match'}/${code}`)),
  );
  await Promise.all(opened);
}

// The phase as the spectator's screen and the match's summary tell it.
async function phaseOn(spectator: Page): Promise<string> {
  if (code === '') return 'lobby';
  const summary = await spectator.request.get(`api/v1/matches/${code}`);
  const { status } = (await summary.json()) as { status: string };
  if (status === 'finished') return 'result';
  if (await spectator.getByTestId('interlude').first().isVisible()) return 'pause';
  // The progress line stands in the wide head and in a phone's alike; a part whose first window is a
  // phone read the wide head only and never saw qualification, elimination or final (2026-12-17).
  const progress = await spectator.getByTestId('arena-progress').allInnerTexts();
  return /stage \d+ \((\w+)\)/.exec(progress.join(' '))?.[1] ?? 'lobby';
}

const scriptOf = (mode: PlayMode): PlayScript => ({
  game: 'bingo',
  roles: [
    role(mode, 'host', 'host'),
    role(mode, 'player', 'player-1'),
    role(mode, 'out', 'host'),
    role(mode, 'spectator', 'player-3'),
  ],
  phases: ['lobby', 'qualification', 'pause', 'elimination', 'final', 'result'],
  start: async (first) => {
    const host = first['host'];
    if (host === undefined) throw new Error('the script has no host page');
    await startDemo(mode, host);
  },
  phase: async (first) => {
    const spectator = first['spectator'];
    return spectator === undefined ? 'lobby' : phaseOn(spectator);
  },
  // What Bingo's sweep declares too: its own text sizes and its intended motion.
  declared: { intendedTextSizes: TEXT_SIZES, intendedMotion: ARENA_MOTION },
});

test('the demo match, played and watched', async ({ browser }) => {
  // The mode of the run (`SBR_PLAY_MODE`, ./playMode): standalone, or inside the website.
  const mode = await startPlayMode();
  try {
    const { folder, findings } = await playMatch(browser, scriptOf(mode), {
      context: { baseURL: mode.baseURL },
      // The arena and the final result are recorded for the screen bench (./playScreens).
      screens: SCREENS,
      // The demo match's length is chance's and the machine's: past the kit's 900 s it ran on and the
      // result was never looked at (played match of 2026-12-13).
      timing: { maxMs: 1_500_000 },
    });
    console.log(
      `played match (${mode.name}): ${String(findings.length)} findings, pictures in ${folder}`,
    );
    // A match that never started is a failure of the script, whatever it found.
    expect(code).not.toBe('');
  } finally {
    await mode.close();
  }
});
