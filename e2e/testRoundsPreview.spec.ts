/**
 * @file   e2e/testRoundsPreview.spec.ts
 * @module e2e
 * @brief  Test rounds in the kit's website preview with "Coming soon" on (K139).
 *
 * Responsibility: against `sk-preview --testers-only` (members: 1001 an admin, 1002 a tester who
 *                 may host, 1003 a member without "May test"): the tester enters, starts and
 *                 plays the first round of a short test round and sees its TEST mark; the member without
 *                 the right sees the kit's notice in place of the game; the round is missing from
 *                 the leaderboard; the admin deletes it and nobody sees it any more.
 *                 Run with `pnpm e2e:preview` (./preview.config) against `pnpm preview`; it starts
 *                 nothing itself.
 * Depends on:     @playwright/test, ./ownPorts.mjs, ./preview.config
 * Spec:           docs/concepts/kit-adoption.md §19; docs/spec/12-testing-strategy.md §4
 */
import { expect, test, type APIRequestContext, type Browser, type Page } from '@playwright/test';

import { SITE_ORIGIN } from './ownPorts.mjs';

const ORIGIN = process.env['SBR_PREVIEW_ORIGIN'] ?? SITE_ORIGIN;
const GAME = `${ORIGIN}/games/bingo/`;
const API = `${GAME}api/v1`;
const ADMIN = 1001;
const TESTER = 1002;
const MEMBER = 1003;

// The preview's sign-in as the website does it: pick the member, then the login hand-over.
async function enter(browser: Browser, member: number): Promise<Page> {
  const page = await (await browser.newContext()).newPage();
  await page.goto(`${ORIGIN}/login?next=%2Fgames%2Fbingo%2Fauth%2Fwebsite&as=${String(member)}`);
  await page.waitForURL(`${GAME}**`);
  return page;
}

async function write(req: APIRequestContext, method: 'post' | 'delete', path: string, data = {}) {
  const session = (await (await req.get(`${API}/session`)).json()) as { csrfToken: string };
  return req[method](`${API}${path}`, {
    data,
    headers: {
      'sec-fetch-site': 'same-origin',
      origin: ORIGIN,
      'x-csrf-token': session.csrfToken,
    },
  });
}

// A short royale with bots in the preview's server (development tools, the fast test rules): the
// host draws until the first round is over; the match then waits for the host's next round.
async function playShortRound(req: APIRequestContext): Promise<string> {
  const made = await write(req, 'post', '/matches', {
    title: 'Preview test round',
    gameType: 'royale',
    drawMode: 'host',
    missedNumbers: { kind: 'noAutoMark' },
    countsForLeaderboard: true,
    maxPlayers: 20,
    roundPause: { kind: 'host' },
    testProfile: 'fast',
    startRule: { kind: 'host' },
    devTools: true,
  });
  expect(made.status()).toBe(201);
  const { code } = (await made.json()) as { code: string };
  expect((await write(req, 'post', `/matches/${code}/join`)).ok()).toBe(true);
  expect((await write(req, 'post', `/matches/${code}/bots`, { upTo: 20 })).ok()).toBe(true);
  expect((await write(req, 'post', `/matches/${code}/start`)).ok()).toBe(true);
  for (let step = 0; step < 300; step += 1) {
    const state = await req.get(`${API}/matches/${code}/state`);
    if (state.ok() && (await state.text()).includes('"roundEnded"')) return code;
    const drawn = await write(req, 'post', `/matches/${code}/draw-next`);
    // Over the server's limit: wait as long as it says.
    const wait = drawn.status() === 429 ? Number(drawn.headers()['retry-after'] ?? 5) * 1000 : 700;
    await new Promise((resolve) => setTimeout(resolve, wait));
  }
  throw new Error('the first round did not end');
}

test('a tester plays a test round that is marked, counts nowhere and is deleted by the admin', async ({
  browser,
}) => {
  // The tester enters and plays a short round; its page carries the TEST mark.
  const tester = await enter(browser, TESTER);
  await expect(tester.getByTestId('testers-only')).toHaveCount(0);
  const code = await playShortRound(tester.request);
  await tester.goto(`${GAME}#/match/${code}`);
  await expect(tester.getByTestId('test-badge').first()).toBeVisible();

  // It is missing from the leaderboard: nobody earned a point in it, the tester is on no board.
  const periods = (await (await tester.request.get(`${API}/leaderboards`)).json()) as {
    items: { id: string }[];
  };
  for (const period of periods.items) {
    const board = await (await tester.request.get(`${API}/leaderboards/${period.id}`)).text();
    expect(board).not.toContain('Preview Tester');
  }

  // A member without "May test" gets the kit's notice, and the round is unknown to them.
  const member = await enter(browser, MEMBER);
  await expect(member.getByTestId('testers-only')).toBeVisible();
  expect((await member.request.get(`${API}/matches/${code}`)).status()).toBe(403);

  // The admin sees it in the Overview and deletes it.
  const admin = await enter(browser, ADMIN);
  await admin.goto(`${GAME}#/admin`);
  await expect(admin.getByTestId(`admin-test-${code}`)).toBeVisible();
  await admin.getByTestId(`admin-test-delete-${code}`).click();
  await admin.getByTestId(`admin-test-delete-${code}-yes`).click();
  await expect(admin.getByTestId(`admin-test-${code}`)).toHaveCount(0);
  expect((await tester.request.get(`${API}/matches/${code}`)).status()).toBe(404);
});

// The host's own choice while the game is public: "Coming soon" is switched off in the kit's
// stand-in (the request its button on /preview/ sends, kit v0.53.0; this computer only) and back on
// at the end for the owner's look.
const soon = (on: boolean) =>
  fetch(`${ORIGIN}/preview/coming-soon?on=${on ? '1' : '0'}`, { method: 'POST' });

test('a host marks a round as a test round with the switch while the game is public', async ({
  browser,
}) => {
  expect((await soon(false)).ok).toBe(true);
  let code = '';
  try {
    const tester = await enter(browser, TESTER);
    // Public: nobody is shut out, and the host sees the switch, off.
    await expect(tester.getByTestId('testers-only')).toHaveCount(0);
    await tester.goto(`${GAME}#/host/new`);
    const toggle = tester.getByTestId('create-test-round').getByRole('switch');
    await expect(toggle).toHaveAttribute('aria-checked', 'false');
    await expect(tester.getByTestId('create-website')).toBeVisible();
    // On: the website box goes away; the round is made with the choice and carries the TEST mark.
    await toggle.click();
    await expect(tester.getByTestId('create-website')).toHaveCount(0);
    const made = await write(tester.request, 'post', '/matches', {
      title: 'Switch test round',
      gameType: 'royale',
      drawMode: 'auto',
      missedNumbers: { kind: 'noAutoMark' },
      maxPlayers: 8,
      preset: 'royale-realtime',
      showOnWebsite: true,
      testRound: true,
    });
    expect(made.status()).toBe(201);
    code = ((await made.json()) as { code: string }).code;
    await tester.goto(`${GAME}#/host/${code}`);
    await expect(tester.getByTestId('test-badge').first()).toBeVisible();
    await expect(tester.getByTestId('host-website')).toHaveCount(0);
    // A member without "May test" does not see it, though the game is public.
    const member = await enter(browser, MEMBER);
    await expect(member.getByTestId('testers-only')).toHaveCount(0);
    expect((await member.request.get(`${API}/matches/${code}`)).status()).toBe(404);
  } finally {
    expect((await soon(true)).ok).toBe(true);
    // Sign in once more so the game learns "Coming soon" is on again; then the admin removes the round.
    const admin = await enter(browser, ADMIN);
    if (code !== '')
      expect((await write(admin.request, 'delete', `/admin/test-rounds/${code}`)).ok()).toBe(true);
  }
});
