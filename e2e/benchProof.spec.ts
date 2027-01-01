/**
 * @file   e2e/benchProof.spec.ts
 * @module e2e
 * @brief  The screen bench's proof for the match's screens: a recorded screen is drawn as the live one is (K319).
 *
 * Responsibility: one test for each way a match is seen (and its host's console, and the lobby that lists it), each reaching its
 *                 state with a played match and then
 *                 calling `proveBench` (./benchProve): the lobby (a match held open, the player in it), the host's start page
 *                 (a match of theirs held open), the waiting room and the cancelled page (a match held in
 *                 its lobby, then aborted), the arena after three draws, a spectator's arena, the arena between
 *                 two rounds (the host starts each round, so it stands still) and the final result. Runs only
 *                 with SBR_BENCH=1. Chromium only (the bench's pictures are the kit's).
 * Depends on:     @playwright/test, ./benchProve, ./realGame
 * Spec:           kit HANDBOOK "The screen bench"; docs/concepts/played-match.md "The screens it records"
 */
import { expect, test, type Browser, type Page } from '@playwright/test';

import { proveBench } from './benchProve.js';
import {
  closeContexts,
  drawNext,
  fillAndStart,
  hostMatch,
  joinFromLobby,
  post,
  signIn,
  stopMatch,
  SHORTEST_TIMED_SEC,
  type NewMatch,
} from './realGame.js';

test.beforeEach(({ browserName }) => {
  test.skip(browserName !== 'chromium', 'the kit takes its pictures in Chromium');
});
test.afterEach(async ({ browser }) => {
  await closeContexts(browser);
});

// A host and a player, signed in, and the match the host created.
async function held(
  browser: Browser,
  match: NewMatch,
): Promise<{ host: Page; player: Page; code: string }> {
  const host = await (await browser.newContext()).newPage();
  const player = await (await browser.newContext()).newPage();
  await signIn(host, 'host');
  await signIn(player, 'player-1');
  return { host, player, code: await hostMatch(host, match) };
}

// The host draws: the match stands still after the third number, so the screen is the same twice.
const HOST_DRAWS: Omit<NewMatch, 'title'> = {
  gameType: 'classic',
  prizes: ['rows-1'],
  drawMode: 'host',
  missed: 'noAutoMark',
};

test('the lobby: the bench draws the recording as the live screen', async ({ browser }) => {
  test.setTimeout(300_000);
  const { host, player, code } = await held(browser, { title: 'Bench lobby', ...HOST_DRAWS });
  try {
    // The player has joined, so the list holds "My matches" too.
    await joinFromLobby(player, code);
    await proveBench(browser, code, 'lobby');
  } finally {
    await stopMatch(host, code);
  }
});

test('the start page: the bench draws the recording as the live screen', async ({ browser }) => {
  test.setTimeout(300_000);
  const { host, code } = await held(browser, { title: 'Bench start', ...HOST_DRAWS });
  try {
    // The host has a match open, so "Your matches" stands above the steps.
    await proveBench(browser, code, 'start', 'host');
  } finally {
    await stopMatch(host, code);
  }
});

test('the waiting room: the bench draws the recording as the live screen', async ({ browser }) => {
  test.setTimeout(300_000);
  const { host, player, code } = await held(browser, { title: 'Bench waiting', ...HOST_DRAWS });
  try {
    await joinFromLobby(player, code);
    await proveBench(browser, code, 'waiting');
    await proveBench(browser, code, 'hostLobby', 'host');
  } finally {
    await stopMatch(host, code);
  }
});

test('the cancelled page: the bench draws the recording as the live screen', async ({
  browser,
}) => {
  test.setTimeout(300_000);
  const { host, player, code } = await held(browser, { title: 'Bench cancelled', ...HOST_DRAWS });
  await joinFromLobby(player, code);
  const aborted = await post(host, `/api/v1/matches/${code}/abort`, { reason: 'bench proof' });
  expect(aborted.status(), 'abort the match').toBeLessThan(300);
  await proveBench(browser, code, 'cancelled');
  await proveBench(browser, code, 'hostCancelled', 'host');
});

test('the arena: the bench draws the recording as the live screen', async ({ browser }) => {
  test.setTimeout(600_000);
  const { host, player, code } = await held(browser, { title: 'Bench arena', ...HOST_DRAWS });
  try {
    await joinFromLobby(player, code);
    await fillAndStart(host, 8);
    for (let i = 0; i < 3; i += 1) await drawNext(host);
    await proveBench(browser, code, 'arena');
    // Someone who did not join watches the same match.
    await proveBench(browser, code, 'spectator', 'player-3');
    // The host's console of the same match.
    await proveBench(browser, code, 'host', 'host');
  } finally {
    await stopMatch(host, code);
  }
});

test('between two rounds: the bench draws the recording as the live screen', async ({
  browser,
}) => {
  // The recap's cards turn by a timer (game/Interlude.tsx, useCardSequence): the recording carries the card on show and
  // the bench rests on it (bench/restingCard.ts). The live page's timer still turns its cards, so the proof gives each card its longest
  // time (15 s, the setting's top): the live picture is taken on the card the recording names.
  test.setTimeout(600_000);
  const admin = await (await browser.newContext()).newPage();
  await signIn(admin, 'admin');
  await post(admin, '/api/v1/admin/screens', { values: { recapCardMs: 15_000 } });
  const { host, player, code } = await held(browser, {
    title: 'Bench interlude',
    gameType: 'royale',
    drawMode: 'auto',
    intervalSec: SHORTEST_TIMED_SEC,
    // The player marks what they miss, so they stay in at the first cut.
    missed: 'autoMarkAfter',
    // The host starts each next round: the match stands still at the cut.
    pause: 'host',
    fast: true,
  });
  try {
    await joinFromLobby(player, code);
    await fillAndStart(host, 8);
    await expect(player.getByTestId('cut-screen')).toBeVisible({ timeout: 120_000 });
    await proveBench(browser, code, 'interlude');
  } finally {
    await stopMatch(host, code);
    await post(admin, '/api/v1/admin/screens', { values: { recapCardMs: 5_000 } });
  }
});

test('the final result: the bench draws the recording as the live screen', async ({ browser }) => {
  test.setTimeout(900_000);
  const { host, player, code } = await held(browser, {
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
    await proveBench(browser, code, 'hostResult', 'host');
  } finally {
    await stopMatch(host, code);
  }
});
