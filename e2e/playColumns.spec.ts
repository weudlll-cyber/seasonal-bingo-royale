/**
 * @file   e2e/playColumns.spec.ts
 * @module e2e
 * @brief  The play columns never scroll, and the result shows places #1 to #3 whole.
 *
 * Responsibility: behind the stand-in website (./websiteStack: the docked chat strip) a member
 *                 hosts a short royale of 20 (bots, host draws) that a second member plays and a
 *                 third watches. In each stage (qualification, elimination, final), after six
 *                 draws, the player's (or the player out's), the spectator's and the host's
 *                 screens are measured at 1280x720, 1278x629, 1366x768, 1920x950 and 1915x1008,
 *                 light and dark: no element of the left or the middle column that scrolls or
 *                 clips (the columns included) has content higher than its box (screen-reader
 *                 text excepted; a box with visible overflow neither scrolls nor cuts), no
 *                 scrollbar anywhere is wider than
 *                 the thin one, the viewer's own standings row shows whole with its points, and
 *                 every standings row (the own one and its pinned copy too) is one line, and the
 *                 watched cards' cells are round, no smaller than their numbers (./roundCells).
 *                 At the end, with a live call (three buttons), the result's places #1 to #3 are
 *                 whole in the window and its end buttons stand in one row at the same sizes.
 *                 Owner decisions of 2026-12-07 (no scrollbar in the play columns; the result's
 *                 first places) and the picture review of 2026-12-08. Matches aborted, accounts
 *                 removed. Chromium only.
 * Depends on:     @playwright/test, @seasonal/kit/testing, ./websiteStack, ./layoutChecks, ./screens,
 *                 ./sharedCallStandIn, ./roundCells, ./acceptance/websiteSweep
 * Spec:           docs/concepts/arena-look.md; docs/spec/01-game-design.md §13
 */
import { expect, test, type Browser, type Page } from '@playwright/test';
import { setTheme } from '@seasonal/kit/testing';

import { BASE, signInMember, webPost } from './acceptance/websiteSweep.js';
import { settled } from './layoutChecks.js';
import { withoutMotion } from './screens.js';
import { roundCellFaults } from './roundCells.js';
import { callSays } from './sharedCallStandIn.js';
import { startWebsiteStack, type WebsiteStack } from './websiteStack.js';

const SIZES = [
  [1280, 720],
  [1278, 629],
  [1366, 768],
  [1920, 950],
  [1915, 1008],
] as const;
const THEMES = ['light', 'dark'] as const;
const STAGES = ['qualification', 'elimination', 'final'] as const;
const HOST = 9141;
const PLAYER = 9142;
const WATCHER = 9143;

let stack: WebsiteStack;

test.beforeAll(async ({ browserName }) => {
  test.skip(browserName !== 'chromium', 'one browser measures the layout');
  test.setTimeout(4 * 60_000);
  stack = await startWebsiteStack();
  stack.addMember({ id: HOST, name: 'Columns_Host', role: 'member', canHost: true });
  stack.addMember({ id: PLAYER, name: 'Columns_Player', role: 'member', canHost: false });
  stack.addMember({ id: WATCHER, name: 'Columns_Watcher', role: 'member', canHost: false });
});

test.afterAll(async ({ browserName }) => {
  if (browserName !== 'chromium') return;
  await stack.removeAccounts();
  await stack.close();
});

async function memberPage(browser: Browser, id: number): Promise<Page> {
  const page = await (await browser.newContext({ bypassCSP: true })).newPage();
  await signInMember(page, stack, id);
  return page;
}

// In the play columns: every box that scrolls or clips (any overflow but visible) whose content is
// higher than the box (screen-reader text, a 1 px clip, excepted).
const columnOverflow = (page: Page) =>
  page.evaluate(() => {
    const found: string[] = [];
    // Its parts and their heights, so the report says what took the room.
    const partsOf = (el: Element): string =>
      [...el.children]
        .map(
          (c) =>
            `${c.className || c.tagName} ${String(Math.round(c.getBoundingClientRect().height))}`,
        )
        .join(', ');
    const main = document.querySelector('.sk-docked-main');
    for (const col of main?.querySelectorAll('.wide-left, .wide-mid') ?? []) {
      for (const el of [col, ...col.querySelectorAll('*')]) {
        if (!el.checkVisibility() || el.closest('.sbr-visually-hidden') !== null) continue;
        // A box that shows what reaches past it (overflow visible) neither scrolls nor cuts.
        if (getComputedStyle(el).overflowY === 'visible') continue;
        const over = el.scrollHeight - el.clientHeight;
        // A 1 px clip is text for screen readers only (any class), not a box that scrolls.
        if (el.clientHeight <= 1 || el.clientWidth <= 1 || over <= 1) continue;
        found.push(`${el.className || el.tagName} scrolls +${String(over)} px (${partsOf(el)})`);
      }
    }
    return found;
  });

// On the whole page: every scrollbar wider than the thin one.
const wideBars = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>('*')]
      .filter((el) => el.checkVisibility() && el.scrollHeight > el.clientHeight + 1)
      .filter((el) => {
        const style = getComputedStyle(el);
        const scrolls = /auto|scroll/.test(style.overflowY);
        const thin = ['thin', 'none'].includes(style.scrollbarWidth);
        return scrolls && !thin && el.offsetWidth - el.clientWidth > 0;
      })
      .map(
        (el) => `${el.className} has a scrollbar of ${String(el.offsetWidth - el.clientWidth)} px`,
      ),
  );

// The viewer's own standings row, with its points, whole: the copy pinned under the list when the
// list shows it, else the row in its list (none for a spectator).
const ownRowCut = (page: Page) =>
  page.evaluate(() => {
    const pick = () => {
      const pinned = document.querySelector('[data-testid="own-row-pinned"]');
      if (pinned?.checkVisibility() === true)
        return [pinned, document.querySelector('.sk-docked-main')] as const;
      const row = document.querySelector('.standings-panel .rank-row.is-own');
      return [row, row?.closest('.rank-list, .sk-scroll-box') ?? null] as const;
    };
    const [own, box] = pick();
    if (own === null || box === null) return [];
    const r = own.getBoundingClientRect();
    const b = box.getBoundingClientRect();
    const note = own.querySelector('.rank-note')?.getBoundingClientRect();
    const whole = r.top >= b.top - 0.5 && r.bottom <= b.bottom + 0.5;
    const points = note !== undefined && note.width >= 1 && note.right <= r.right + 0.5;
    return whole && points ? [] : [`own standings row not whole: ${own.textContent}`];
  });

// Every standings row on one line, the own row and its pinned copy included: its points stand
// level with its rank (picture review of 2026-12-08: "35 pts" under the own row with "▲").
const rowsOnTwoLines = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll('.standings-panel .rank-row, [data-testid="own-row-pinned"]')]
      .filter((row) => row.checkVisibility())
      .flatMap((row) => {
        const middle = (el: Element | null) => {
          const r = el?.getBoundingClientRect();
          return r === undefined ? null : r.top + r.height / 2;
        };
        const num = middle(row.querySelector('.rank-num'));
        const note = middle(row.querySelector('.rank-note'));
        if (num === null || note === null || Math.abs(num - note) <= 2) return [];
        // What the row held: its classes, the name's size, the row's width and each part's.
        const parts = [...row.children]
          .map(
            (c) =>
              `${c.className || c.tagName} ${String(Math.round(c.getBoundingClientRect().width))}`,
          )
          .join(', ');
        const name = row.querySelector<HTMLElement>('.rank-name');
        const how = `${row.className}; name ${name === null ? '-' : getComputedStyle(name).fontSize}; row ${String(row.clientWidth)}: ${parts}`;
        return [`standings row on two lines: ${row.textContent} (${how})`];
      }),
  );

const faults = async (page: Page) => [
  ...(await columnOverflow(page)),
  ...(await wideBars(page)),
  ...(await ownRowCut(page)),
  ...(await rowsOnTwoLines(page)),
  // The watched cards (spectator, player out): round cells, balls no smaller than numbers.
  ...(await roundCellFaults(page, '[data-testid^="watch-card-"]')).faults,
];

// Every size and theme of one screen; the faults name the screen. Under reduced motion, so the
// live screen comes to rest (./screens withoutMotion).
async function checkScreen(page: Page, what: string): Promise<void> {
  await withoutMotion(page, () => checkThemes(page, what));
}

// The four watched cards' height against the middle column's (decision of 2026-12-08: they fit
// at every size), in the run's output for the report; nothing where none are shown.
async function logWatchedRoom(page: Page, where: string): Promise<void> {
  const room = await page.evaluate(() => {
    const cards = document.querySelector('.sk-docked-main .watch-cards:not(.is-following)');
    const col = cards?.closest('.wide-mid') ?? null;
    if (cards === null || col === null) return null;
    return `watch-cards ${String(Math.round(cards.getBoundingClientRect().height))} px in a column of ${String(col.clientHeight)} px`;
  });
  if (room !== null) console.log(`watched cards: ${where}: ${room}`);
}

async function checkThemes(page: Page, what: string): Promise<void> {
  for (const theme of THEMES) {
    await setTheme(page, theme);
    for (const [width, height] of SIZES) {
      await page.setViewportSize({ width, height });
      // The fit settles after a resize (its scale is measured on the next frames).
      const where = `${what} ${theme} ${String(width)}x${String(height)}`;
      // A failing screen is attached to the report (the page is not the test's own fixture).
      await settled(async () => {
        expect(await faults(page), where).toEqual([]);
      }).catch(async (error: unknown) => {
        const path = test.info().outputPath('failing-screen.png');
        await page.screenshot({ path });
        await test.info().attach(where, { path, contentType: 'image/png' });
        throw error;
      });
      await logWatchedRoom(page, where);
    }
  }
}

// Whether the round is over: the host's console offers the next round, or the match ended.
async function roundOver(host: Page): Promise<boolean> {
  if (await host.getByRole('button', { name: /^Start next round/ }).isVisible()) return true;
  return (await host.getByTestId('host-status').getAttribute('data-status')) === 'finished';
}

// The host's draw through the API; false when the round is over (the host starts the next).
// DRAW_NOT_ALLOWED comes both while the last number's window is open and after the round, so
// the console says which; a refused call counts against the host's rate limit (CI 47906043456:
// treating every refusal as the round's end spent it, and the next round stayed RATE_LIMITED).
async function draw(host: Page, code: string): Promise<boolean> {
  for (let i = 0; i < 60; i += 1) {
    const r = await webPost(host, stack, `/matches/${code}/draw-next`, {});
    if (r.ok()) return true;
    const answer = await r.text();
    if (answer.includes('DRAW_NOT_ALLOWED') && (await roundOver(host))) return false;
    await host.waitForTimeout(answer.includes('RATE_LIMITED') ? 5_000 : 500);
  }
  throw new Error('no draw and no round end');
}

// Starts the next round once the console offers it (waits out a rate limit).
async function nextRound(host: Page, code: string): Promise<void> {
  for (let i = 0; i < 30; i += 1) {
    const r = await webPost(host, stack, `/matches/${code}/next-round`, {});
    if (r.ok()) return;
    const limited = (await r.text()).includes('RATE_LIMITED');
    await host.waitForTimeout(limited ? 5_000 : 1_000);
    if (!limited) return;
  }
}

// Draws until the stage `stage` has had six draws (starting next rounds on the way).
async function reachStage(host: Page, code: string, stage: string): Promise<void> {
  let drawsInStage = 0;
  for (let i = 0; i < 400 && drawsInStage < 6; i += 1) {
    if (!(await draw(host, code))) {
      await nextRound(host, code);
      continue;
    }
    const head = (await host.locator('.match-head').textContent()) ?? '';
    drawsInStage = head.includes(`(${stage})`) ? drawsInStage + 1 : 0;
  }
  expect(drawsInStage, `six draws in the ${stage}`).toBe(6);
}

// Places #1 to #3 of the result whole in the window, and the end buttons in one row, at every
// size: with a live call, so all three show ("Join the call" made "Verify this match" stand alone
// at 1280x720, picture review of 2026-12-08). A viewer without an own card has the buttons in the
// free right column (owner answer of 2026-12-15): they wrap there, so they must only stand whole in
// the window.
async function firstPlacesWhole(page: Page, what: string, ownCard = true): Promise<void> {
  await expect(page.getByTestId('result')).toBeVisible({ timeout: 60_000 });
  await callSays(page, 'ready', { call: 7, status: 'live', signedIn: true });
  await expect(page.getByTestId('end-actions').locator('a')).toHaveCount(3);
  for (const [width, height] of SIZES) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(700);
    const cut = await page.evaluate(() => {
      const rows = [...document.querySelectorAll('.final-list .rank-row')].slice(0, 3);
      const list = document.querySelector('.final-list')?.getBoundingClientRect();
      return rows
        .filter((row) => {
          const r = row.getBoundingClientRect();
          const inList =
            list === undefined || (r.top >= list.top - 0.5 && r.bottom <= list.bottom + 0.5);
          return !inList || r.bottom > window.innerHeight || r.top < 0;
        })
        .map((row) => row.textContent);
    });
    expect(cut, `${what} ${String(width)}x${String(height)}: places #1 to #3 cut`).toEqual([]);
    // The end buttons stand in one row (each one's top within a pixel of the first's); in the right
    // column of a viewer without an own card each stands whole inside the window.
    const boxes = await page.getByTestId('end-actions').evaluate((nav) =>
      [...nav.children].map((b) => {
        const r = b.getBoundingClientRect();
        return { top: Math.round(r.top), bottom: r.bottom, right: r.right };
      }),
    );
    const label = `${what} ${String(width)}x${String(height)}`;
    if (ownCard) {
      const first = boxes[0]?.top ?? 0;
      expect(
        boxes.every((b) => Math.abs(b.top - first) <= 1),
        `${label}: the end buttons in one row (${boxes.map((b) => b.top).join(', ')})`,
      ).toBe(true);
    } else {
      expect(
        boxes.every((b) => b.top >= 0 && b.bottom <= height && b.right <= width),
        `${label}: the end buttons whole in the window`,
      ).toBe(true);
    }
  }
}

// Draws to the match's end (the host starts each next round).
async function playToEnd(host: Page, code: string): Promise<void> {
  for (let i = 0; i < 600; i += 1) {
    if (await draw(host, code)) continue;
    const status = await host.getByTestId('host-status').getAttribute('data-status');
    if (status === 'finished') return;
    await nextRound(host, code);
  }
  throw new Error('the royale did not finish');
}

test('the play columns never scroll, and the result shows its first places', async ({
  browser,
}) => {
  test.setTimeout(30 * 60_000);
  const host = await memberPage(browser, HOST);
  const created = await webPost(host, stack, '/matches', {
    title: 'Play columns',
    gameType: 'royale',
    drawMode: 'host',
    missedNumbers: { kind: 'autoMarkAfter', delayMs: 3_000 },
    countsForLeaderboard: false,
    maxPlayers: 20,
    roundPause: { kind: 'host' },
    startRule: { kind: 'host' },
    testProfile: 'fast',
  });
  expect(created.status(), 'create the match').toBe(201);
  const { code } = (await created.json()) as { code: string };
  try {
    const player = await memberPage(browser, PLAYER);
    expect((await webPost(player, stack, `/matches/${code}/join`, {})).status()).toBe(204);
    expect((await webPost(host, stack, `/matches/${code}/bots`, { upTo: 20 })).ok()).toBe(true);
    await host.goto(`${stack.origin}${BASE}/#/host/${code}`);
    // Each bot joins on its own; the start waits for all of them.
    await expect(host.getByTestId('host-players').locator('li')).toHaveCount(20, {
      timeout: 30_000,
    });
    await host.getByTestId('start-match').click();
    await expect(host.getByTestId('host-status')).toHaveAttribute('data-status', 'running', {
      timeout: 30_000,
    });
    const watcher = await memberPage(browser, WATCHER);
    await player.goto(`${stack.origin}${BASE}/#/match/${code}`);
    await watcher.goto(`${stack.origin}${BASE}/#/match/${code}`);
    for (const stage of STAGES) {
      await reachStage(host, code, stage);
      await checkScreen(player, `player, ${stage}`);
      await checkScreen(watcher, `spectator, ${stage}`);
      await checkScreen(host, `host, ${stage}`);
    }
    await playToEnd(host, code);
    await firstPlacesWhole(player, 'player result');
    await firstPlacesWhole(watcher, 'spectator result', false);
  } finally {
    const match = await host.request.get(`${stack.origin}${BASE}/api/v1/matches/${code}`);
    const { status } = (await match.json()) as { status: string };
    if (status === 'lobby' || status === 'running')
      await webPost(host, stack, `/matches/${code}/abort`, { reason: 'test cleanup' });
  }
});
