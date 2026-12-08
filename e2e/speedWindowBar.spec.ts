/**
 * @file   e2e/speedWindowBar.spec.ts
 * @module e2e
 * @brief  The speed-window bar runs the whole window from the ball's landing (01 §6).
 *
 * Responsibility: behind the stand-in website (./websiteStack) a member hosts a classic match
 *                 for a full card (no one can win before 24 numbers, so no round end and no cut
 *                 interrupts the bars) with host draws that a second member plays. For 20
 *                 consecutive draws the player's screen records when the ball took the new number,
 *                 when the bar began to empty (its animation starts after its delay: the landing)
 *                 and when it was empty: the landing comes 2.2 s (the longest animation, host
 *                 draws) after the number, and the bar's visible run is the speed window, 3 s,
 *                 each within 100 ms (owner decisions of 2026-12-07 and 2026-12-08). The measured
 *                 times are written to the report. Match aborted, accounts removed. Chromium only.
 * Depends on:     @playwright/test, @sbr/contracts, ./websiteStack, ./acceptance/websiteSweep
 * Spec:           docs/spec/01-game-design.md §6, §13
 */
import { expect, test, type Browser, type Page } from '@playwright/test';
import { DRAW_ANIMATION_MAX_MS } from '@sbr/contracts';

import { BASE, signInMember, webPost } from './acceptance/websiteSweep.js';
import { startWebsiteStack, type WebsiteStack } from './websiteStack.js';

const HOST = 9151;
const PLAYER = 9152;
const WINDOW_MS = 3_000;
const SLACK_MS = 100;
// Consecutive draws measured; a full card needs at least 24.
const DRAWS = 20;

let stack: WebsiteStack;

test.beforeAll(async ({ browserName }) => {
  test.skip(browserName !== 'chromium', 'one browser measures the timing');
  test.setTimeout(4 * 60_000);
  stack = await startWebsiteStack();
  stack.addMember({ id: HOST, name: 'Bar_Host', role: 'member', canHost: true });
  stack.addMember({ id: PLAYER, name: 'Bar_Player', role: 'member', canHost: false });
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

interface BarTimes {
  readonly item: number;
  readonly drawnAt: number;
  readonly startAt: number;
  readonly endAt: number;
}

// Records on the page, per draw: when the ball took the number, and when the bar's emptying
// started and ended (the clock of performance.now()). The start is read from the animation's own
// timeline (its start time plus its delay): the `animationstart` event can be dispatched late, at
// the landing the page renders the landed draw into the cards (CI 47936271626 locally: the event
// 230 ms late). The end is the `animationend` event's own time stamp, not when it was handled.
const watchBar = (page: Page) =>
  page.evaluate(() => {
    const w = window as unknown as { barLog: Record<string, number>[] };
    w.barLog = [];
    let last: string | undefined;
    new MutationObserver(() => {
      const item = document.querySelector<HTMLElement>('[data-testid="current-ball"]')?.dataset[
        'item'
      ];
      if (item !== undefined && item !== last) {
        last = item;
        w.barLog.push({ item: Number(item), drawnAt: performance.now() });
      }
    }).observe(document.body, { subtree: true, childList: true, attributes: true });
    // When the bar's emptying began on the document timeline (the clock of performance.now()).
    const startOf = (e: AnimationEvent): number => {
      const run = (e.target as Element)
        .getAnimations()
        .find((a) => (a as CSSAnimation).animationName === 'sbr-window');
      const start = run?.startTime;
      if (typeof start !== 'number') return performance.now();
      return start + (run?.effect?.getTiming().delay ?? 0);
    };
    const note = (key: string) => (e: AnimationEvent) => {
      const entry = w.barLog.at(-1);
      if (e.animationName !== 'sbr-window' || entry === undefined) return;
      entry[key] = key === 'startAt' ? startOf(e) : e.timeStamp;
    };
    document.addEventListener('animationstart', note('startAt'), true);
    document.addEventListener('animationend', note('endAt'), true);
  });

const barLog = (page: Page): Promise<BarTimes[]> =>
  page.evaluate(() => (window as unknown as { barLog: BarTimes[] }).barLog);

// The host's draw through the API, retried while the last number's window is still open.
async function draw(host: Page, code: string): Promise<void> {
  for (let i = 0; i < 40; i += 1) {
    const r = await webPost(host, stack, `/matches/${code}/draw-next`, {});
    if (r.ok()) return;
    await host.waitForTimeout((await r.text()).includes('RATE_LIMITED') ? 5_000 : 500);
  }
  throw new Error('the host could not draw');
}

// One draw: the landing 2.2 s after the number, the bar's run the window, each within 100 ms.
function checkTimes(e: BarTimes): void {
  const landing = e.startAt - e.drawnAt;
  const run = e.endAt - e.startAt;
  const measured = `item ${String(e.item)}: landing ${landing.toFixed(0)} ms, bar ${run.toFixed(0)} ms`;
  test.info().annotations.push({ type: 'bar', description: measured });
  // In the run's output, for the report.
  console.log(`speed-window bar: ${measured}`);
  const what = String(e.item);
  expect(Math.abs(landing - DRAW_ANIMATION_MAX_MS), `landing of ${what}`).toBeLessThan(SLACK_MS);
  expect(Math.abs(run - WINDOW_MS), `bar run of ${what}`).toBeLessThan(SLACK_MS);
}

test('the speed-window bar runs the whole window from the landing', async ({ browser }) => {
  // 20 host draws, each unlocked 5.5 s after the one before (D12, D13).
  test.setTimeout(6 * 60_000);
  const host = await memberPage(browser, HOST);
  const created = await webPost(host, stack, '/matches', {
    title: 'Speed window bar',
    gameType: 'classic',
    prizes: ['fullCard'],
    drawMode: 'host',
    missedNumbers: { kind: 'autoMarkAfter', delayMs: 3_000 },
    countsForLeaderboard: false,
    maxPlayers: 6,
    startRule: { kind: 'host' },
  });
  expect(created.status(), 'create the match').toBe(201);
  const { code } = (await created.json()) as { code: string };
  try {
    const player = await memberPage(browser, PLAYER);
    expect((await webPost(player, stack, `/matches/${code}/join`, {})).status()).toBe(204);
    expect((await webPost(host, stack, `/matches/${code}/bots`, { upTo: 6 })).ok()).toBe(true);
    await host.goto(`${stack.origin}${BASE}/#/host/${code}`);
    await expect(host.getByTestId('host-players').locator('li')).toHaveCount(6, {
      timeout: 30_000,
    });
    await host.getByTestId('start-match').click();
    await expect(host.getByTestId('host-status')).toHaveAttribute('data-status', 'running', {
      timeout: 30_000,
    });
    await player.goto(`${stack.origin}${BASE}/#/match/${code}`);
    await expect(player.getByTestId('arena')).toBeVisible({ timeout: 30_000 });
    await watchBar(player);
    for (let n = 0; n < DRAWS; n += 1) {
      await draw(host, code);
      // This draw's own entry, once its bar has run (the previous entry's end does not count:
      // the new number may reach the page after the draw call has answered).
      await expect
        .poll(async () => (await barLog(player))[n]?.endAt, { timeout: 15_000 })
        .toBeDefined();
    }
    const log = await barLog(player);
    expect(log).toHaveLength(DRAWS);
    for (const e of log) checkTimes(e);
  } finally {
    const match = await host.request.get(`${stack.origin}${BASE}/api/v1/matches/${code}`);
    const { status } = (await match.json()) as { status: string };
    if (status === 'lobby' || status === 'running')
      await webPost(host, stack, `/matches/${code}/abort`, { reason: 'test cleanup' });
  }
});
