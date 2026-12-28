/**
 * @file   e2e/acceptance/fitAudit.spec.ts
 * @module e2e/acceptance
 * @brief  Fit audit: every screen a player, host or guest sees, looked at with the kit's sweep.
 *
 * Responsibility: opens every screen (the router's routes, states of a real royale and classic
 *                 match with bots, standalone and in the website stand-in, the maintenance page,
 *                 a website guest) and hands it to ./kitSweep, which looks at it at the kit's
 *                 sizes and Bingo's edges and writes what it finds to
 *                 reports/logs/<tag>-kit-sweep.log. Matches aborted, no account created.
 *                 SBR_ACCEPTANCE=1, Chromium, one worker (toggles maintenance). The website-mode
 *                 match test names its steps (test.step), stops after 30 minutes, and keeps a trace
 *                 of every context when it fails, so a hang shows where it stood.
 * Depends on:     node:fs, node:path, @playwright/test, ../realGame, ../devStack,
 *                 ../websiteStack, ./kitSweep, ./screenPlay, ./websiteSweep
 * Spec:           docs/concepts/fit-audit.md; docs/spec/01-game-design.md §13
 */
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';

import { expect, test, type Browser, type BrowserContext, type Page } from '@playwright/test';

import { MAINTENANCE_FLAG } from '../devStack.js';
import {
  closeContexts,
  drawNext,
  fillAndStart,
  hostMatch,
  joinFromLobby,
  post,
  signIn,
  stopMatch,
  type Who,
} from '../realGame.js';
import { startWebsiteStack, type WebsiteStack } from '../websiteStack.js';
import { MEMBERS, STEPS, TITLES } from './hardestData.js';
import { dividerWithinFloor, kitLooks, openMenu, SWEEP_DPR, sweepFindings } from './kitSweep.js';
import { tapCurrent } from './screenPlay.js';
import { BASE, signInMember, sweep, webPost } from './websiteSweep.js';

test.use({ trace: 'off' });
test.describe.configure({ mode: 'default' });

// The audit makes its contexts by hand, which Playwright does not trace: each one traces itself
// (newContext), and the traces of a test that failed are kept with the report.
test.afterEach(async ({ browser }, testInfo) => {
  if (testInfo.status !== testInfo.expectedStatus) {
    for (const [i, context] of browser.contexts().entries()) {
      const name = `trace-${String(i)}`;
      const file = testInfo.outputPath(`${name}.zip`);
      await context.tracing.stop({ path: file }).catch(() => undefined);
      await testInfo.attach(name, { path: file, contentType: 'application/zip' }).catch(() => {});
    }
  }
  await closeContexts(browser);
});

async function newContext(browser: Browser): Promise<BrowserContext> {
  const context = await browser.newContext({
    bypassCSP: true,
    colorScheme: 'light',
    deviceScaleFactor: SWEEP_DPR,
  });
  await context.tracing.start();
  return context;
}

async function newPage(browser: Browser, who: Who | null): Promise<Page> {
  const context = await newContext(browser);
  const page = await context.newPage();
  if (who !== null) await signIn(page, who);
  return page;
}

// One screen of the standalone game.
const measure = (page: Page, screen: string) => kitLooks(page, `standalone-${screen}`);

// Opens a route and waits for one of its test ids ("a|b": either).
async function visit(page: Page, hash: string, testIds: string): Promise<void> {
  await page.goto(`/#/${hash}`);
  const sel = testIds
    .split('|')
    .map((id) => `[data-testid="${id}"]`)
    .join(', ');
  await expect(page.locator(sel).first()).toBeVisible({ timeout: 20_000 });
}

test('fit: the pages without a match', async ({ browser }) => {
  test.setTimeout(60 * 60_000);
  const guest = await newPage(browser, null);
  const pages = [
    ['', 'lobby-guest', 'lobby-list|lobby-empty'],
    ['sign-in', 'sign-in', 'sign-in-form'],
    ['register', 'register', 'register-form'],
    ['forgot-password', 'forgot-password', 'forgot-form'],
    ['reset-password', 'reset-password', 'reset-form'],
    ['leaderboard', 'leaderboard', 'leaderboard-page'],
    ['players/dev-host', 'profile', 'profile-page'],
  ] as const;
  for (const [hash, screen, id] of pages) {
    await visit(guest, hash, id);
    await measure(guest, screen);
  }
  const host = await newPage(browser, 'host');
  const signedIn = [
    ['', 'lobby', 'lobby-list|lobby-empty'],
    ['account', 'account', 'account-page'],
    ['host/new', 'host-new', 'create-match'],
    ['quicktest', 'quicktest', 'test-page'],
  ] as const;
  for (const [hash, screen, id] of signedIn) {
    await visit(host, hash, id);
    await measure(host, screen);
  }
});

// The admin area and "Start a match" with "More choices" open: the looks the admin specs made on
// every push until the kit's v0.43.0 (K130), now only here (the admin can be an organizer, the
// owner alone has Technical).
test('fit: the admin area and the start page', async ({ browser }) => {
  test.setTimeout(60 * 60_000);
  const admin = await newPage(browser, 'admin');
  const sections = ['', '/history', '/presets', '/league', '/accounts', '/screens'] as const;
  for (const section of sections) {
    await admin.goto(`/#/admin${section}`);
    await expect(admin.getByRole('navigation', { name: 'Admin' })).toBeVisible();
    await admin.waitForLoadState('networkidle');
    await measure(admin, `admin${section.replace('/', '-') || '-overview'}`);
  }
  const owner = await newPage(browser, 'owner');
  await owner.goto('/#/admin/technical');
  await expect(owner.getByRole('note')).toBeVisible();
  await measure(owner, 'admin-technical');
  const host = await newPage(browser, 'host');
  await host.goto('/#/host/new');
  await host.getByTestId('start-type-royale').click();
  await host.getByTestId('start-preset-royale-realtime').click();
  await host.getByTestId('start-more').click();
  await measure(host, 'host-new-more');
});

// Host draws until the match waits for its host (a round's end) or `done` shows on the host.
async function drawUntil(host: Page, tapper: Page, done: string): Promise<void> {
  const next = host.getByTestId('host-next-round');
  const ready = host.locator('[data-testid="host-draw-next"]:enabled');
  const target = host.locator(done);
  for (let i = 0; i < 400; i += 1) {
    if ((await target.count()) > 0) return;
    await expect(ready.or(next).or(target).first()).toBeVisible({ timeout: 30_000 });
    if ((await next.count()) > 0 || (await target.count()) > 0) return;
    await drawNext(host);
    await tapCurrent(tapper).catch(() => undefined);
  }
  throw new Error(`not reached: ${done}`);
}

// A second open match, made only so the lobby shows two entries.
const SECOND_MATCH = {
  title: TITLES.second,
  gameType: 'royale',
  drawMode: 'host',
  missedNumbers: { kind: 'noAutoMark' },
  countsForLeaderboard: false,
  maxPlayers: 20,
  roundPause: { kind: 'host' },
  startRule: { kind: 'host' },
  testProfile: 'fast',
};

// The lobby lists a new match with its next refresh, not with the page's first answer: the look
// waits until both open matches stand in it (the floor of the first two entries).
async function bothListed(page: Page): Promise<void> {
  const entries = page.locator('[data-testid="lobby-list"] > .lobby-item');
  await expect.poll(() => entries.count(), { timeout: 30_000 }).toBeGreaterThanOrEqual(2);
}

// The lobby side: the console before the start, a player's waiting room and My matches.
async function lobbyScreens(browser: Browser, host: Page, code: string): Promise<void> {
  await measure(host, 'console-lobby');
  const joiner = await newPage(browser, 'player-2');
  // The lobby with two open matches in it (the floor of the first two entries); the second is
  // aborted after the look, never deleted.
  const second = await post(host, '/api/v1/matches', SECOND_MATCH);
  expect(second.status(), 'create the second open match').toBe(201);
  const secondCode = ((await second.json()) as { code: string }).code;
  await visit(joiner, '', 'lobby-list');
  await bothListed(joiner);
  await measure(joiner, 'lobby-open');
  await post(host, `/api/v1/matches/${secondCode}/abort`, { reason: 'test cleanup' });
  await joinFromLobby(joiner, code);
  await measure(joiner, 'waiting-room');
  await visit(joiner, '', 'my-matches');
  await measure(joiner, 'my-matches');
  await joiner.context().close();
}

// A running round: console, the host's own player screen, a spectator (top 4, one followed).
async function roundScreens(host: Page, player: Page, watcher: Page): Promise<void> {
  await measure(host, 'console-round');
  await measure(player, 'player-royale');
  await measure(watcher, 'spectator-4');
  await watcher.locator('.rank-name-btn').first().click();
  await expect(watcher.locator('.watch-cards.is-following')).toBeVisible();
  await measure(watcher, 'spectator-1');
  await watcher.getByRole('button', { name: 'Back to the top 4' }).click();
}

test('fit: a royale from the lobby to the results', async ({ browser }) => {
  test.setTimeout(120 * 60_000);
  const host = await newPage(browser, 'host');
  const code = await hostMatch(host, {
    title: TITLES.audit,
    gameType: 'royale',
    drawMode: 'host',
    missed: 'autoMarkAfter',
    maxPlayers: 20,
    pause: 'host',
    fast: true,
  });
  try {
    expect((await post(host, `/api/v1/matches/${code}/join`, {})).status()).toBe(204);
    await lobbyScreens(browser, host, code);
    await fillAndStart(host, 20);
    const player = await host.context().newPage();
    await player.goto(`/#/match/${code}`);
    await expect(player.getByTestId('arena')).toBeVisible({ timeout: 30_000 });
    for (let i = 0; i < 3; i += 1) {
      await drawNext(host);
      await tapCurrent(player).catch(() => undefined);
    }
    const watcher = await newPage(browser, 'player-1');
    await visit(watcher, `match/${code}`, 'watch-cards');
    await roundScreens(host, player, watcher);
    await drawUntil(host, player, '[data-testid="host-status"][data-status="finished"]');
    await expect(player.getByTestId('interlude')).toBeVisible({ timeout: 20_000 });
    await measure(player, 'interlude-player');
    await measure(host, 'interlude-console');
    await measure(watcher, 'interlude-spectator');
    await playToEnd(host, player);
    await expect(player.getByTestId('result')).toBeVisible({ timeout: 30_000 });
    await expect(watcher.getByTestId('result')).toBeVisible({ timeout: 30_000 });
    await measure(player, 'results-player');
    await measure(watcher, 'results-spectator');
    await measure(host, 'results-console');
    await visit(watcher, `verify/${code}`, 'verify-page');
    await measure(watcher, 'verify');
  } finally {
    await stopMatch(host, code);
  }
});

// Starts each next round and draws until the match is over.
async function playToEnd(host: Page, player: Page): Promise<void> {
  const finished = '[data-testid="host-status"][data-status="finished"]';
  for (let round = 0; round < 30; round += 1) {
    const next = host.getByTestId('host-next-round');
    if ((await next.count()) > 0) await next.click();
    await expect(next).toHaveCount(0, { timeout: 10_000 });
    await drawUntil(host, player, finished);
    if ((await host.locator(finished).count()) > 0) return;
  }
  throw new Error('the royale did not finish');
}

test('fit: a classic round', async ({ browser }) => {
  test.setTimeout(30 * 60_000);
  const host = await newPage(browser, 'host');
  const code = await hostMatch(host, {
    title: TITLES.classic,
    gameType: 'classic',
    drawMode: 'host',
    missed: 'autoMarkAfter',
    maxPlayers: 11,
  });
  try {
    expect((await post(host, `/api/v1/matches/${code}/join`, {})).status()).toBe(204);
    await fillAndStart(host, 11);
    const player = await host.context().newPage();
    await player.goto(`/#/match/${code}`);
    await expect(player.getByTestId('arena')).toBeVisible({ timeout: 30_000 });
    for (let i = 0; i < 3; i += 1) await drawNext(host);
    await measure(player, 'player-classic');
  } finally {
    await stopMatch(host, code);
  }
});

test('fit: the maintenance page', async ({ browser }) => {
  test.setTimeout(20 * 60_000);
  const guest = await newPage(browser, null);
  mkdirSync(path.dirname(MAINTENANCE_FLAG), { recursive: true });
  writeFileSync(MAINTENANCE_FLAG, 'Fit audit: back in a few minutes.');
  try {
    await expect
      .poll(
        async () =>
          ((await (await guest.request.get('/api/v1/maintenance')).json()) as { on: boolean }).on,
        {
          timeout: 5_000,
        },
      )
      .toBe(true);
    await visit(guest, '', 'maintenance-page');
    await measure(guest, 'maintenance');
  } finally {
    rmSync(MAINTENANCE_FLAG, { force: true });
  }
});

test('fit: a guest in website mode', async ({ browser }) => {
  test.setTimeout(30 * 60_000);
  const stack = await startWebsiteStack();
  try {
    // A started game is closed until the website's "Coming soon" flag is known (K139, fail closed;
    // the stand-in is http, so there is no season feed): one member's sign-in says "open".
    stack.addMember({
      id: 9301,
      name: 'Flag_Setter',
      role: 'member',
      canHost: false,
      steps: STEPS,
    });
    await memberPage(browser, stack, 9301);
    const guest = await newPage(browser, null);
    await guest.goto(`${stack.origin}/games/bingo/#/`);
    await expect(
      guest.getByTestId('lobby-list').or(guest.getByTestId('lobby-empty')).first(),
    ).toBeVisible({
      timeout: 30_000,
    });
    await measure(guest, 'website-guest');
  } finally {
    await stack.close();
  }
});

// The website-mode sweep (./websiteSweep): the stand-in website's members, a context each; their
// header's worst case is `STEPS` (./hardestData).

async function memberPage(browser: Browser, stack: WebsiteStack, id: number): Promise<Page> {
  const context = await newContext(browser);
  const page = await context.newPage();
  await signInMember(page, stack, id);
  return page;
}

// A host-drawn match made by the host member; its console opens. Returns its code.
async function webMatch(
  host: Page,
  stack: WebsiteStack,
  game: 'royale' | 'classic',
): Promise<string> {
  const created = await webPost(host, stack, '/matches', {
    title: game === 'royale' ? TITLES.royale : TITLES.webClassic,
    gameType: game,
    drawMode: 'host',
    missedNumbers: { kind: 'autoMarkAfter', delayMs: 3_000 },
    countsForLeaderboard: false,
    maxPlayers: 20,
    startRule: { kind: 'host' },
    ...(game === 'royale'
      ? { roundPause: { kind: 'host' }, testProfile: 'fast' }
      : { prizes: ['rows-1'] }),
  });
  expect(created.status(), 'create the match').toBe(201);
  const { code } = (await created.json()) as { code: string };
  await host.goto(`${stack.origin}${BASE}/#/host/${code}`);
  await expect(host.getByTestId('host-console')).toBeVisible({ timeout: 30_000 });
  return code;
}

// Teardown: an open or running match is aborted, never deleted.
async function webStop(host: Page, stack: WebsiteStack, code: string): Promise<void> {
  const match = await host.request.get(`${stack.origin}${BASE}/api/v1/matches/${code}`);
  const { status } = (await match.json()) as { status: string };
  if (status !== 'lobby' && status !== 'running') return;
  const r = await webPost(host, stack, `/matches/${code}/abort`, { reason: 'test cleanup' });
  expect(r.status(), `abort ${code}`).toBeLessThan(300);
}

// Bots through the API (the console's bot field is a development tool, left out of the
// production client the website stand-in serves), then the console's own start.
async function webFillAndStart(
  host: Page,
  stack: WebsiteStack,
  code: string,
  upTo: number,
): Promise<void> {
  expect((await webPost(host, stack, `/matches/${code}/bots`, { upTo })).status()).toBeLessThan(
    300,
  );
  await expect(host.getByTestId('host-players').locator('li')).toHaveCount(upTo, {
    timeout: 30_000,
  });
  await host.getByTestId('start-match').click();
  await expect(host.getByTestId('host-status')).toHaveAttribute('data-status', 'running', {
    timeout: 30_000,
  });
}

// The player joins, the lobby side is swept, the bots fill the match and it starts.
async function webLobby(
  host: Page,
  player: Page,
  stack: WebsiteStack,
  code: string,
): Promise<void> {
  await sweep(host, 'console-lobby');
  // Two open matches for the lobby's floor; the second is aborted after the look.
  const second = await webPost(host, stack, '/matches', SECOND_MATCH);
  expect(second.status(), 'create the second open match').toBe(201);
  const secondCode = ((await second.json()) as { code: string }).code;
  await player.goto(`${stack.origin}${BASE}/#/`);
  await expect(player.getByTestId('lobby-list')).toBeVisible({ timeout: 30_000 });
  await bothListed(player);
  await sweep(player, 'lobby-open');
  await webStop(host, stack, secondCode);
  expect((await webPost(player, stack, `/matches/${code}/join`, {})).status()).toBe(204);
  await player.goto(`${stack.origin}${BASE}/#/match/${code}`);
  await expect(player.getByTestId('waiting-room')).toBeVisible({ timeout: 30_000 });
  await sweep(player, 'waiting-room');
  await webFillAndStart(host, stack, code, 20);
  await expect(player.getByTestId('arena')).toBeVisible({ timeout: 30_000 });
  for (let i = 0; i < 3; i += 1) {
    await drawNext(host);
    await tapCurrent(player).catch(() => undefined);
  }
}

// A round, the interlude after it and the results, for console, player and a spectator.
async function webRoyale(host: Page, player: Page, watcher: Page): Promise<void> {
  await test.step('the round looks', async () => {
    await sweep(host, 'console-round');
    await sweep(player, 'player-royale');
    await sweep(watcher, 'spectator-4');
  });
  await test.step('the royale played to its first round end', async () => {
    await drawUntil(host, player, '[data-testid="host-status"][data-status="finished"]');
    await expect(player.getByTestId('interlude')).toBeVisible({ timeout: 20_000 });
  });
  await test.step('the interlude looks', async () => {
    await sweep(player, 'interlude-player');
    await sweep(host, 'interlude-console');
    await sweep(watcher, 'interlude-spectator');
  });
  await test.step('the royale played to its end', async () => {
    await playToEnd(host, player);
    await expect(player.getByTestId('result')).toBeVisible({ timeout: 30_000 });
    await expect(watcher.getByTestId('result')).toBeVisible({ timeout: 30_000 });
  });
  await test.step('the results looks', async () => {
    await sweep(player, 'results-player');
    await sweep(watcher, 'results-spectator');
    await sweep(host, 'results-console');
  });
}

test('fit: every match screen in website mode (the docked layout baseline, K18)', async ({
  browser,
}) => {
  // About three times its normal 8 to 11 minutes: a hang fails here, with the step it stood in,
  // long before the job's 240 minutes (which kill a run without a trace of where it was).
  test.setTimeout(30 * 60_000);
  const stack = await test.step('start the stack', async () => {
    const started = await startWebsiteStack();
    for (const [id, name] of MEMBERS) {
      started.addMember({ id, name, role: 'member', canHost: true, steps: STEPS });
    }
    return started;
  });
  const host = await memberPage(browser, stack, 9101);
  const codes: string[] = [];
  try {
    await test.step('the header lobby look', () => sweep(host, 'header-lobby'));
    await test.step('the menu look', () => kitLooks(host, 'website-header-menu', openMenu));
    await test.step('create the royale', async () => {
      codes.push(await webMatch(host, stack, 'royale'));
    });
    const player = await memberPage(browser, stack, 9102);
    await test.step('the lobby', () => webLobby(host, player, stack, codes[0] ?? ''));
    const watcher = await memberPage(browser, stack, 9103);
    await test.step('the watcher', async () => {
      await watcher.goto(`${stack.origin}${BASE}/#/match/${codes[0] ?? ''}`);
      await expect(watcher.getByTestId('watch-cards')).toBeVisible({ timeout: 30_000 });
    });
    await test.step('the royale', () => webRoyale(host, player, watcher));
    await test.step('create the classic', async () => {
      codes.push(await webMatch(host, stack, 'classic'));
    });
    await test.step('the join, fill and start', async () => {
      const joined = await webPost(player, stack, `/matches/${codes[1] ?? ''}/join`, {});
      expect(joined.status()).toBe(204);
      await webFillAndStart(host, stack, codes[1] ?? '', 11);
    });
    await test.step('the classic arena', async () => {
      await player.goto(`${stack.origin}${BASE}/#/match/${codes[1] ?? ''}`);
      await expect(player.getByTestId('arena')).toBeVisible({ timeout: 30_000 });
    });
    await test.step('the draws', async () => {
      for (let i = 0; i < 3; i += 1) await drawNext(host);
    });
    await test.step('the classic look', () => sweep(player, 'player-classic'));
  } finally {
    await test.step('the stops', async () => {
      for (const code of codes) await webStop(host, stack, code);
      await stack.removeAccounts();
      await stack.close();
    });
  }
});

// One short royale of 16 players that plays itself to the end, the player taking part; true when
// its result puts the "Out of the match" divider within the first 7 places.
async function royaleToResult(host: Page, player: Page, stack: WebsiteStack): Promise<boolean> {
  const created = await webPost(host, stack, '/matches', {
    title: TITLES.divider,
    gameType: 'royale',
    drawMode: 'auto',
    drawIntervalMs: 5_500,
    missedNumbers: { kind: 'autoMarkAfter', delayMs: 3_000 },
    countsForLeaderboard: false,
    maxPlayers: 16,
    roundPause: { kind: 'wait', ms: 5_000 },
    startRule: { kind: 'host' },
    testProfile: 'fast',
  });
  expect(created.status(), 'create the match').toBe(201);
  const { code } = (await created.json()) as { code: string };
  expect((await webPost(player, stack, `/matches/${code}/join`, {})).status()).toBe(204);
  await host.goto(`${stack.origin}${BASE}/#/host/${code}`);
  await webFillAndStart(host, stack, code, 16);
  await player.goto(`${stack.origin}${BASE}/#/match/${code}`);
  for (const page of [player, host]) {
    await expect(page.getByTestId('result')).toBeVisible({ timeout: 8 * 60_000 });
  }
  return dividerWithinFloor(player, 'website-divider-search');
}

// The 7 places' floor on its hard case (owner decision of 2026-11-24): a result whose divider
// stands within the first 7 places, as the player's and the console's screen. 16 players leave 4
// for the final; only shields that save three more move the divider past place 6, so a further
// match is played then.
test('fit: the docked result with the divider among the first 7 places', async ({ browser }) => {
  test.setTimeout(60 * 60_000);
  const stack = await startWebsiteStack();
  for (const [id, name] of MEMBERS) {
    stack.addMember({ id, name, role: 'member', canHost: true, steps: STEPS });
  }
  try {
    const host = await memberPage(browser, stack, 9101);
    const player = await memberPage(browser, stack, 9102);
    let within = false;
    for (let match = 0; match < 4 && !within; match += 1) {
      within = await royaleToResult(host, player, stack);
    }
    expect(within, 'a result with the divider within the first 7 places').toBe(true);
    await sweep(player, 'results-divider-player');
    await sweep(host, 'results-divider-console');
  } finally {
    await stack.removeAccounts();
    await stack.close();
  }
});

// Last, after every screen was looked at: the sweep (`pnpm sweep`, which starts a new log) is red
// when the log holds a finding. A run by hand through the main config keeps its log across runs
// and judges nothing here.
test('fit: the sweep found nothing', () => {
  test.skip(process.env['SBR_SWEEP_RUN'] !== '1', 'only in a run of pnpm sweep');
  expect(sweepFindings()).toEqual([]);
});
