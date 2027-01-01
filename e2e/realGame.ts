/**
 * @file   e2e/realGame.ts
 * @module e2e
 * @brief  Page helpers for the real game: quick sign-in, host a match, join, read the arena.
 *
 * Responsibility: one way for every real-game spec to sign in with the development quick
 *                 sign-in, create a match with every choice spelled out (API) and open its
 *                 console, join from the lobby, start
 *                 it with bots, press Draw next once its window allows, read the current
 *                 number and the standings from a screen, post as the signed-in account (with
 *                 its CSRF token), stop a match in teardown, close the test's contexts and
 *                 register and delete a test player account through the API; the
 *                 draw ticker's entries, the root font size and the two Test a match constants
 *                 (missed-number delay, the no-bonus line) the specs share.
 * Depends on:     @playwright/test, @sbr/contracts (the missed-number delay, the shortest draw interval),
 *                 ./menu, ./signedPost, ./devStack, ./fromThisSite
 * Used by:        ./acceptance/combos, the real-game specs, ./acceptance/fitAudit.spec
 * Spec:           docs/spec/15-implementation-plan.md WP-12, WP-13; docs/spec/12-testing-strategy.md §4
 */
import { DEFAULT_AUTO_MARK_DELAY_MS, shortestDrawIntervalMs } from '@sbr/contracts';
import {
  expect,
  request,
  type APIRequestContext,
  type APIResponse,
  type Browser,
  type Locator,
  type Page,
} from '@playwright/test';

import { CLIENT_URL } from './devStack.js';
import { FROM_THIS_SITE } from './fromThisSite.js';
import { openMenu } from './menu.js';
import { signedPost } from './signedPost.js';

// The password of every test account the specs register.
export const TEST_PASSWORD = 'correct horse battery staple';

export const testEmail = (name: string): string => `${name}@example.com`;

// Registers a player through the API, in a context of its own (the cookie of its session).
export async function registerTestPlayer(name: string): Promise<APIRequestContext> {
  const player = await request.newContext({
    baseURL: CLIENT_URL,
    extraHTTPHeaders: FROM_THIS_SITE,
  });
  const registered = await player.post('/api/v1/auth/register', {
    data: { email: testEmail(name), displayName: name, password: TEST_PASSWORD },
  });
  expect(registered.status()).toBe(201);
  return player;
}

// Teardown: signs in as the test player again, deletes the account with its password and
// closes the context; a failed deletion fails the test, so no account is left behind unnoticed.
export async function deleteTestPlayer(player: APIRequestContext, name: string): Promise<void> {
  await player.post('/api/v1/auth/login', {
    data: { email: testEmail(name), password: TEST_PASSWORD },
  });
  const session = (await (await player.get('/api/v1/session')).json()) as { csrfToken: string };
  const gone = await player.delete('/api/v1/me', {
    headers: { 'x-csrf-token': session.csrfToken },
    data: { password: TEST_PASSWORD },
  });
  expect(gone.status(), 'test account deleted').toBe(204);
  await player.dispose();
}

export type Who = 'host' | 'admin' | 'owner' | 'player-1' | 'player-2' | 'player-3';

// The first page of a run is slow (the dev server compiles on demand): the page must have
// its session (signed in or not) before the quick sign-in is used, and gets 20 s for it.
const SETTLE_MS = 20_000;

const CHIP_ROLE: Readonly<Record<Who, string>> = {
  host: 'organizer',
  admin: 'admin',
  owner: 'owner',
  'player-1': 'player',
  'player-2': 'player',
  'player-3': 'player',
};

export async function signIn(page: Page, who: Who): Promise<void> {
  await page.goto('/#/');
  // The bar knows the session (signed in or not); on a phone its account items wait behind
  // the menu (./menu).
  await expect(page.locator('[data-session="known"]')).toBeAttached({ timeout: SETTLE_MS });
  await openMenu(page);
  await page.getByTestId('dev-menu').click();
  await page.getByTestId(`dev-sign-in-${who}`).click();
  await expect(page.getByTestId('signed-in-as')).toContainText(
    // The chip names the highest role.
    `dev-${who} (${CHIP_ROLE[who]})`,
    { timeout: SETTLE_MS },
  );
}

export interface NewMatch {
  readonly title: string;
  readonly gameType: 'royale' | 'classicSeasons' | 'classic';
  readonly prizes?: readonly string[];
  readonly drawMode: 'auto' | 'host';
  readonly intervalSec?: number;
  readonly missed: 'autoMarkAfter' | 'noAutoMark';
  readonly maxPlayers?: number;
  // Royale: the host starts each next round (D14), or a wait of that many seconds;
  // otherwise the default wait.
  readonly pause?: 'host' | number;
  // Development only: the server's fast test profile (a short royale).
  readonly fast?: boolean;
  // The leaderboard switch; otherwise the default of the game type (on for royale only).
  readonly leaderboard?: boolean;
}

// Creates the match through the API with every choice spelled out (the Organizer's page
// takes them from a preset: ./startMatch.spec) and opens its console; returns its code.
export async function hostMatch(page: Page, m: NewMatch): Promise<string> {
  const created = await post(page, '/api/v1/matches', {
    title: m.title,
    gameType: m.gameType,
    ...(m.prizes === undefined ? {} : { prizes: m.prizes }),
    drawMode: m.drawMode,
    ...(m.intervalSec === undefined ? {} : { drawIntervalMs: m.intervalSec * 1000 }),
    missedNumbers:
      m.missed === 'autoMarkAfter'
        ? { kind: 'autoMarkAfter', delayMs: MISSED_DELAY_MS }
        : { kind: 'noAutoMark' },
    countsForLeaderboard: m.leaderboard ?? m.gameType === 'royale',
    maxPlayers: m.maxPlayers ?? 20,
    ...(m.gameType === 'royale' ? { roundPause: roundPauseOf(m.pause) } : {}),
    ...(m.fast === true ? { testProfile: 'fast' } : {}),
    startRule: { kind: 'host' },
  });
  expect(created.status(), 'create the match').toBe(201);
  const { code } = (await created.json()) as { code: string };
  await page.goto(`/#/host/${code}`);
  await expect(page.getByTestId('host-console')).toBeVisible();
  return code;
}

// The royale pause as the API takes it: the host starts each round, or a wait (15 s unless given).
function roundPauseOf(pause: NewMatch['pause']) {
  return pause === 'host' ? { kind: 'host' } : { kind: 'wait', ms: (pause ?? 15) * 1000 };
}

export async function joinFromLobby(page: Page, code: string): Promise<void> {
  await page.goto('/#/');
  await page.getByTestId(`join-${code}`).click();
  await expect(page.getByTestId('waiting-room')).toBeVisible();
}

export async function fillAndStart(host: Page, upTo: number): Promise<void> {
  // The console has loaded the lobby (the bots field only exists there).
  await expect(host.getByTestId('bots-up-to')).toBeVisible();
  await host.getByTestId('bots-up-to').fill(String(upTo));
  await host.getByTestId('fill-bots').click();
  // The bots join one after the other, each in its own transaction (engine.fillWithBots): the wait grows with
  // their number. 60 of them took more than 20 s on a loaded machine (58 had joined); 1 s each is three times
  // what a bot needs when the machine is free (under 0.33 s).
  await expect(host.getByTestId('host-players').locator('li')).toHaveCount(upTo, {
    timeout: Math.max(20_000, upTo * 1_000),
  });
  await host.getByTestId('start-match').click();
  await expect(host.getByTestId('host-status')).toHaveAttribute('data-status', 'running', {
    timeout: 20_000,
  });
}

// Teardown: aborts the match ("test cleanup") when it is still open or running; a finished
// or aborted match is left as it is. `page` must be signed in as the match's host.
export async function stopMatch(page: Page, code: string): Promise<void> {
  const match = await page.request.get(`/api/v1/matches/${code}`);
  const { status } = (await match.json()) as { status: string };
  if (status !== 'lobby' && status !== 'running') return;
  const r = await post(page, `/api/v1/matches/${code}/abort`, { reason: 'test cleanup' });
  expect(r.status(), `abort ${code}`).toBeLessThan(300);
}

// A POST as the page's signed-in account, with its CSRF token (as the client sends it; ./signedPost).
export const post = (page: Page, path: string, data: unknown): Promise<APIResponse> =>
  signedPost(page.request, path, data);

// The numbers drawn so far, as the draw ticker lists them.
export const tickerItems = (page: Page): Locator =>
  page.getByTestId('draw-ticker').locator(':scope > *');

// The default missed-number delay (01 §6), the shortest timed-draw interval that goes with it
// (D12: the ruleset's own rule), and what the player's bonus line says without a speed bonus in a
// Test a match run.
export const MISSED_DELAY_MS = DEFAULT_AUTO_MARK_DELAY_MS;
export const SHORTEST_TIMED_MS = shortestDrawIntervalMs(MISSED_DELAY_MS, null);
export const SHORTEST_TIMED_SEC = SHORTEST_TIMED_MS / 1000;
export const NO_BONUS_TEXT = '+0 speed bonus (not counted in Test a match cuts)';

// The root font size of the page (16 px is the browser's own).
export const atFont = (page: Page, px: number): Promise<void> =>
  page.evaluate((font) => {
    document.documentElement.style.fontSize = font === 16 ? '' : `${String(font)}px`;
  }, px);

// The current number on a screen (data-item of the ball), or null before the first draw.
export async function currentItem(page: Page): Promise<number | null> {
  const value = await page.getByTestId('current-ball').getAttribute('data-item');
  return value === null ? null : Number(value);
}

// Host draws: waits until Draw next is enabled (the previous window closed, or after a
// round the default 15 s pause, D21), presses, and waits until the new number is on the
// host's screen.
export async function drawNext(host: Page): Promise<void> {
  const button = host.getByTestId('host-draw-next');
  await expect(button).toBeEnabled({ timeout: 25_000 });
  const before = await tickerItems(host).count();
  await button.click();
  await expect
    .poll(async () => tickerItems(host).count(), {
      timeout: 10_000,
      // Every 100 ms: the play-through times missed numbers from the moment this returns.
      intervals: [100],
    })
    .not.toBe(before);
}

// After each test of a spec that opens its own browser contexts: close them all. Left
// open, their pages keep sockets and timers running in the worker and slow every later
// test there (NIGHT-4: WebKit tests took minutes and timed out at the end of a run).
export async function closeContexts(browser: Browser): Promise<void> {
  await Promise.all(browser.contexts().map((context) => context.close()));
}
