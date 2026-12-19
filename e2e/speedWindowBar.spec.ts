/**
 * @file   e2e/speedWindowBar.spec.ts
 * @module e2e
 * @brief  The speed-window bar runs the whole window from the ball's landing (01 §6).
 *
 * Responsibility: behind the stand-in website (./websiteStack) a member hosts a classic match
 *                 for a full card (no one can win before 24 numbers, so no round end and no cut
 *                 interrupts the bars) with host draws that a second member plays. For 20
 *                 consecutive draws the player's screen records when the draw's step reached the
 *                 page, how often a bar was mounted, when the bar began to empty (its animation
 *                 starts after its delay: the landing) and when it was empty: one bar per draw, the
 *                 landing 2.2 s (the longest animation, host draws) after the step, and the bar's
 *                 run what it was mounted with, each within 100 ms; that is the speed window, 3 s,
 *                 less at most 500 ms for a draw that reached the page late (the bar then ends
 *                 with the server's window; owner decisions of 2026-12-07 and 2026-12-08). The measured
 *                 times are written to the report. After the last draw a reload shows no bar for the
 *                 number that was already there (owner answer of 2026-12-15). Match aborted,
 *                 accounts removed. Chromium only.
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
// How late a draw may reach the page on a loaded runner: its bar runs that much shorter.
const LATE_MS = 500;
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
  readonly mounts: number;
  // The run the bar was mounted with (`--win-ms`): the window less the draw's lateness.
  readonly plannedMs: number;
  readonly startAt: number;
  readonly endAt: number;
}

// Before the page loads: when each step's room frame (`events`, ../apps/web/src/game/matchRoom)
// reached the page, on the clock of performance.now(). The game counts a draw's landing from
// there (2026-12-08), not from the render that shows it, which can come later.
function recordStepFrames(): void {
  const frames: number[] = [];
  (window as unknown as { stepFrames: number[] }).stepFrames = frames;
  const Native = window.WebSocket;
  window.WebSocket = class extends Native {
    constructor(url: string | URL, protocols?: string | string[]) {
      super(url, protocols);
      this.addEventListener('message', (e: MessageEvent) => {
        if (typeof e.data === 'string' && e.data.includes('["events"')) frames.push(e.timeStamp);
      });
    }
  };
}

// Records on the page, per draw: when its step reached the page (else when the ball took the
// number), how often a bar was mounted for
// it, and when the bar's emptying started and ended (the clock of performance.now()). Both are
// read from the animation's own timeline (its start time plus its delay, plus its duration at the
// end, read when it ended): its events can be dispatched late, at the landing the page renders
// the landed draw into the cards (CI 47936271626 locally: `animationstart` 230 ms late). A bar
// restarted by a second mount shows as two mounts (2026-12-08: 373 ms median late).
const watchBar = (page: Page) =>
  page.evaluate(() => {
    const w = window as unknown as { barLog: Record<string, number>[]; stepFrames?: number[] };
    w.barLog = [];
    let last: string | undefined;
    // A mounted bar of the draw in hand: counted, with the run it was mounted with.
    const noteBar = (n: Node): void => {
      const entry = w.barLog.at(-1);
      if (entry === undefined || !(n instanceof HTMLElement) || !n.matches('.window-bar')) return;
      entry['mounts'] = (entry['mounts'] ?? 0) + 1;
      const span = n.querySelector('span');
      entry['plannedMs'] = Number.parseFloat(span?.style.getPropertyValue('--win-ms') ?? '');
    };
    new MutationObserver((records) => {
      const item = document.querySelector<HTMLElement>('[data-testid="current-ball"]')?.dataset[
        'item'
      ];
      if (item !== undefined && item !== last) {
        last = item;
        const drawnAt = w.stepFrames?.at(-1) ?? performance.now();
        w.barLog.push({ item: Number(item), drawnAt, mounts: 0 });
      }
      for (const r of records) r.addedNodes.forEach(noteBar);
    }).observe(document.body, { subtree: true, childList: true, attributes: true });
    // Where the bar's emptying begins or ends on the document timeline.
    const timeOf = (e: AnimationEvent, end: boolean): number => {
      const run = (e.target as Element)
        .getAnimations()
        .find((a) => (a as CSSAnimation).animationName === 'sbr-window');
      const start = run?.startTime;
      const timing = run?.effect?.getComputedTiming();
      if (typeof start !== 'number' || timing === undefined) return Number.NaN;
      return start + (end ? Number(timing.endTime) : (timing.delay ?? 0));
    };
    const note = (key: string) => (e: AnimationEvent) => {
      const entry = w.barLog.at(-1);
      if (e.animationName !== 'sbr-window' || entry === undefined) return;
      entry[key] = timeOf(e, key === 'endAt');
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

// One draw: one bar, the landing 2.2 s after the number, the bar's run what it was planned with,
// each within 100 ms; the plan is the window, less a late draw's delay.
function checkTimes(e: BarTimes): void {
  const landing = e.startAt - e.drawnAt;
  const run = e.endAt - e.startAt;
  const measured = `item ${String(e.item)}: landing ${landing.toFixed(0)} ms, bar ${run.toFixed(0)} of ${String(e.plannedMs)} ms, mounted ${String(e.mounts)}x`;
  test.info().annotations.push({ type: 'bar', description: measured });
  // In the run's output, for the report.
  console.log(`speed-window bar: ${measured}`);
  const what = String(e.item);
  expect(e.mounts, `bars mounted for ${what}`).toBe(1);
  expect(Math.abs(landing - DRAW_ANIMATION_MAX_MS), `landing of ${what}`).toBeLessThan(SLACK_MS);
  expect(Math.abs(run - e.plannedMs), `bar run of ${what}`).toBeLessThan(SLACK_MS);
  expect(e.plannedMs, `window of ${what}`).toBeLessThanOrEqual(WINDOW_MS);
  expect(WINDOW_MS - e.plannedMs, `lateness of ${what}`).toBeLessThanOrEqual(LATE_MS);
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
    await player.addInitScript(recordStepFrames);
    await player.goto(`${stack.origin}${BASE}/#/match/${code}`);
    // A new hash alone loads no page: the reload runs the frame recorder before the game.
    await player.reload();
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
    // Owner answer of 2026-12-15: a number that was already there when the page loaded (a reload,
    // a late join) shows no bar, although the match is still on.
    await player.reload();
    await expect(player.getByTestId('arena')).toBeVisible({ timeout: 30_000 });
    await expect(player.getByTestId('current-ball')).toBeVisible();
    await expect(player.locator('.window-bar')).toHaveCount(0);
  } finally {
    const match = await host.request.get(`${stack.origin}${BASE}/api/v1/matches/${code}`);
    const { status } = (await match.json()) as { status: string };
    if (status === 'lobby' || status === 'running')
      await webPost(host, stack, `/matches/${code}/abort`, { reason: 'test cleanup' });
  }
});
