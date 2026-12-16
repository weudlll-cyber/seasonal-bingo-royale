/**
 * @file   e2e/playerFit.spec.ts
 * @module e2e
 * @brief  No page scroll during a round: player screen, spectator screen and host console.
 *
 * Responsibility: in a running round of a real match (host draws, plays along; royale 11 and 40
 *                 players, classic 11) at 1280×720 to 1920×950: no page scroll, key elements in the
 *                 window, standings rows apart, ball text inside it, side column not scrolling, top
 *                 3 and own row whole; on a phone ball, numbers, card in view. One measurement per
 *                 screen/size; the player's small "Last numbers" balls round at 1279×663;
 *                 Chromium saves player-fit-*. On phones, the host console and
 *                 1280×720 at root font 16/20/24 px (Chromium): no text and no card number below
 *                 14 px times the font scale (the kit's floor), nothing cut, covered or too wide
 *                 (./acceptance/fitProbe). Match aborted afterwards, also on failure.
 * Depends on:     @playwright/test, ./realGame, ./layoutChecks, ./screens, ./acceptance/fitProbe
 * Spec:           docs/spec/01-game-design.md §13
 */
import { expect, test, type Page } from '@playwright/test';

import {
  closeContexts,
  drawNext,
  fillAndStart,
  hostMatch,
  post,
  signIn,
  stopMatch,
} from './realGame.js';
import {
  expectBallFitsIn,
  expectBoxesInWindow,
  expectInWindow,
  expectOwnPlaceIn,
  expectRowsApartIn,
  layoutReport,
  settled,
} from './layoutChecks.js';
import { probe } from './acceptance/fitProbe.js';
import { captureThemes, SHOTS_DIR } from './screens.js';

const DESKTOPS = [
  { name: '1280x720', size: { width: 1280, height: 720 } },
  { name: '1366x768', size: { width: 1366, height: 768 } },
  { name: '1536x730', size: { width: 1536, height: 730 } },
  { name: '1890x850', size: { width: 1890, height: 850 } },
  { name: '1920x950', size: { width: 1920, height: 950 } },
] as const;
const PHONE = { name: 'phone', size: { width: 390, height: 844 } } as const;

test.afterEach(async ({ browser }) => {
  await closeContexts(browser);
});

async function atSize(page: Page, size: { width: number; height: number }): Promise<void> {
  await page.setViewportSize(size);
  await page.evaluate(() => {
    window.scrollTo(0, 0);
  });
}

// What each screen must show in one window (selectors; the last match is measured).
const SCREENS = {
  player: {
    ball: '[data-testid="current-ball"]',
    'drawn numbers': '[data-testid="draw-ticker"]',
    card: '.own-cards .live-card',
    standings: '[data-testid="standings-panel"]',
    // The row in the list, or its copy below the list while the list has it out of view.
    'own row': '[data-testid="standings-panel"] .rank-row.is-own',
  },
  spectator: {
    ball: '[data-testid="current-ball"]',
    'drawn numbers': '[data-testid="draw-ticker"]',
    'watched cards': '[data-testid="watch-cards"]',
    standings: '[data-testid="standings-panel"]',
  },
  console: {
    ball: '[data-testid="current-ball"]',
    'drawn numbers': '[data-testid="draw-ticker"]',
    'Draw next': '[data-testid="host-draw-next"]',
    standings: '[data-testid="standings-panel"]',
  },
} as const satisfies Record<string, Record<string, string>>;

// One measurement per size (WebKit spends seconds on every round trip to the page),
// repeated until the layout has settled after the resize (settled()).
async function checkDesktops(page: Page, screen: keyof typeof SCREENS, label: string) {
  for (const { name, size } of DESKTOPS) {
    await atSize(page, size);
    const what = `${label} ${screen} ${name}`;
    await settled(async () => {
      const report = await layoutReport(page, SCREENS[screen]);
      expectInWindow(report, what);
      expectRowsApartIn(report, what);
      expectBallFitsIn(report, what);
      if (screen !== 'console') expectOwnPlaceIn(report, what);
    });
  }
}

// On a phone: the ball (its text inside), the drawn numbers and the card(s) in view.
async function checkPhone(page: Page, screen: 'player' | 'spectator', label: string) {
  await atSize(page, PHONE.size);
  const first3 = Object.fromEntries(Object.entries(SCREENS[screen]).slice(0, 3));
  const what = `${label} ${screen} phone`;
  await settled(async () => {
    const report = await layoutReport(page, first3);
    expectBoxesInWindow(report, what);
    expectBallFitsIn(report, what);
  });
}

// The viewer's status as the server sends it, with the Summer boost and the Spring growth
// active, a Winter shield charge and two seasons collected: the fullest side column. Every
// answer carries it for the viewer (`me`) as the one entry from step 0: a delta answer
// (since > 0) leaves out the player list and brings its own status, which once replaced an
// injection keyed by the player list (master CI run 45041420629, webkit-mobile).
async function withEffects(page: Page): Promise<void> {
  await page.route('**/api/v1/matches/*/state*', async (route) => {
    const response = await route.fetch();
    const body = (await response.json()) as {
      me: string | null;
      view: { ownerStatus: Record<string, unknown[]> };
    };
    if (body.me !== null) {
      body.view.ownerStatus[body.me] = [
        {
          step: 0,
          multiplier: { factor: 1.5, remainingDraws: 5 },
          growth: { pointsPerMark: 2, remainingDraws: 4 },
          shieldCharges: 1,
          seasons: ['spring', 'summer'],
        },
      ];
    }
    await route.fulfill({ response, json: body });
  });
}

// A ranked row's smallest width is what it takes: the column is sized from it, so a row that
// reports less runs into the column beside it (the rank number's flex-basis counted nothing and
// the points broke at their space, played match of 2026-12-13).
async function checkRowsSayTheirWidth(page: Page): Promise<void> {
  const short = await page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>('.standings-panel .rank-row')].map((row) => {
      row.style.width = 'min-content';
      const over = row.scrollWidth - row.clientWidth;
      row.style.width = '';
      return over;
    }),
  );
  expect(Math.max(...short), 'a standings row wider than it says').toBeLessThanOrEqual(1);
}

// The host's final has one pattern and a narrow column: that pattern takes the whole list, and the
// abort reason's hint stands whole (played match of 2026-12-13: "1 / row" and "shown to pla").
async function checkConsoleWords(page: Page, gameType: string): Promise<void> {
  await longNames(page);
  await atSize(page, { width: 1150, height: 663 });
  await page.waitForTimeout(3_000);
  const cut = await page.evaluate(() => {
    const input = document.querySelector<HTMLInputElement>('[data-testid="abort-reason"]');
    const context = document.createElement('canvas').getContext('2d');
    if (input === null || context === null) return Number.NaN;
    const style = getComputedStyle(input);
    context.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
    const padding = parseFloat(style.paddingLeft) + parseFloat(style.paddingRight);
    return Math.round(context.measureText(input.placeholder).width + padding - input.clientWidth);
  });
  const short = await page.evaluate(() => {
    // A copy of the list with one pattern, beside the real one: the page's own is not touched.
    const list = document.querySelector('.host-patterns ul');
    if (list === null) return Number.NaN;
    const alone = list.cloneNode(true) as HTMLElement;
    while (alone.children.length > 1) alone.lastElementChild?.remove();
    list.after(alone);
    // Against the list's content box: its padding is not the pattern's to take.
    const { paddingLeft, paddingRight } = getComputedStyle(alone);
    const inner = alone.clientWidth - parseFloat(paddingLeft) - parseFloat(paddingRight);
    const short = Math.round(inner - (alone.firstElementChild?.getBoundingClientRect().width ?? 0));
    alone.remove();
    return short;
  });
  expect.soft(cut, "the abort reason's hint cut").toBeLessThanOrEqual(0);
  if (gameType === 'royale') {
    expect.soft(short, 'a lone pattern narrower than its list').toBeLessThanOrEqual(1);
    await checkPatternWords(page);
  }
}

// "Patterns reached": a pattern's name and its points stand on one line each and inside their half
// of the list (played match of 2026-12-14: "1 / row", and "Both diagonals" lay against "300 pts").
async function checkPatternWords(host: Page): Promise<void> {
  const broken = await host.evaluate(() => {
    const lines = (el: Element): number => {
      const range = document.createRange();
      range.selectNodeContents(el);
      return new Set([...range.getClientRects()].map((r) => Math.round(r.top / 8))).size;
    };
    return [...document.querySelectorAll('.host-pattern')]
      .filter((li) => {
        const words = [...li.querySelectorAll('.host-pattern__name, .host-pattern__points')];
        const right = li.getBoundingClientRect().right;
        return words.some((el) => lines(el) > 1 || el.getBoundingClientRect().right > right + 0.5);
      })
      .map((li) => li.textContent);
  });
  expect.soft(broken, 'pattern names or points broken or outside their half').toEqual([]);
}

// The console and the watcher's screen fit again when their patterns grow (names and "+N more"
// come with the completions): a row is made higher by hand, the window a pixel lower, so the kit
// fits again. The fit must see the column's content past the column (the arena's `self: true`).
async function checkGrownPatterns(page: Page, rows: string): Promise<void> {
  const row = page.locator(rows).first();
  await atSize(page, DESKTOPS[0].size);
  await row.evaluate((li) => {
    li.style.height = '16rem';
  });
  await atSize(page, { width: 1280, height: 719 });
  await settled(async () => {
    const over = await page.evaluate(
      () => document.documentElement.scrollHeight - window.innerHeight,
    );
    expect(over, 'page scroll with a grown pattern list').toBeLessThanOrEqual(0);
  });
  await row.evaluate((li) => {
    li.style.height = '';
  });
}

// The small balls of "Last numbers" are round at the owner's 150 % window: beside the drum the
// player's column gives them no less than their two lines of text (played match of 2026-12-14:
// they were ovals, 21 by 30 px).
async function checkBallsRound(player: Page): Promise<void> {
  await atSize(player, { width: 1279, height: 663 });
  await settled(async () => {
    const oval = await player.evaluate(() =>
      [...document.querySelectorAll('.last-balls > .last-ball:not([hidden])')]
        .map((ball) => ball.getBoundingClientRect())
        .filter((box) => Math.abs(box.width - box.height) > 1)
        .map((box) => `${String(Math.round(box.width))}x${String(Math.round(box.height))}`),
    );
    expect(oval, 'last numbers that are not round').toEqual([]);
  });
}

// The host draws the round out, up to the recap between rounds: up to 75 numbers, each after its
// speed window, so the test gets the time.
async function drawToPause(host: Page): Promise<void> {
  test.setTimeout(test.info().timeout + 600_000);
  // One question that never waits: the button goes when the round ends, and asking "enabled?"
  // after "visible?" waited for it for good (CI run of 8ffdaab).
  const ready = host.locator('[data-testid="host-draw-next"]:enabled');
  await expect(async () => {
    if (await ready.isVisible()) await drawNext(host);
    await expect(host.getByTestId('interlude')).toBeVisible({ timeout: 500 });
  }).toPass({ timeout: 600_000, intervals: [100] });
}

// The demo match's long names in every ranked row on the page.
async function longNames(page: Page): Promise<void> {
  await page.locator('.rank-name').evaluateAll((names) => {
    for (const name of names) name.textContent = 'Demo_Gwendolyn_Ashbrooke';
  });
}

// The watcher between rounds: the recap stays beside the watched cards, whose column takes only
// what is left (played match of 2026-12-13: the cards lay over "Top of the round").
async function checkWatcherPause(watcher: Page): Promise<void> {
  // At desktop size first: the phone recap shows a podium, with a rank note only when a climber's
  // card happens to exist (the watcher arrives here at phone size).
  await atSize(watcher, DESKTOPS[0].size);
  await expect(watcher.locator('.interlude .rank-note').first()).toBeVisible();
  // Also narrower, where the fit settles under 1 and text stays larger than the scale's units.
  for (const width of [1279, 1150, 1024]) {
    await atSize(watcher, DESKTOPS[0].size);
    // The recap's rows come one after another: renamed once they are all there.
    await watcher.waitForTimeout(3_000);
    await longNames(watcher);
    await atSize(watcher, { width, height: 663 });
    // The kit fits again a few frames after the resize; a check that passes before that saw the
    // old fit.
    await watcher.waitForTimeout(3_000);
    await settled(async () => {
      const found = await watcher.evaluate(() => {
        const notes = [...document.querySelectorAll('.interlude .rank-note')];
        const box = (selector: string) => document.querySelector(selector)?.getBoundingClientRect();
        const right = Math.max(...notes.map((n) => n.getBoundingClientRect().right));
        const names = [...document.querySelectorAll('.interlude .rank-name')];
        return {
          short: names.filter((n) => n.textContent !== 'Demo_Gwendolyn_Ashbrooke').length,
          under: Math.round(right - (box('.watch-grid')?.left ?? 0)),
          past: Math.round((box('.wide-right')?.right ?? 0) - window.innerWidth),
        };
      });
      const at = `at ${String(width)} px`;
      expect(found.short, `recap rows without the long name ${at}`).toBe(0);
      expect(found.under, `recap under the watched cards ${at}`).toBeLessThanOrEqual(0);
      expect(found.past, `standings past the window ${at}`).toBeLessThanOrEqual(0);
    });
  }
}

// The controls' column says it is at least as wide as its widest button, so the console's columns
// cannot squeeze it under its words (played match of 2026-12-13: "Start next round now" stood out
// of its button at 1279x663).
async function checkControlsSayTheirWidth(host: Page): Promise<void> {
  const short = await host.evaluate(() => {
    const least = (el: HTMLElement): number => {
      el.style.width = 'min-content';
      const width = el.getBoundingClientRect().width;
      el.style.width = '';
      return width;
    };
    const column = document.querySelector<HTMLElement>('.wide-console > .host-controls');
    if (column === null) return Number.NaN;
    const buttons = [...column.querySelectorAll('button')];
    return Math.round(Math.max(...buttons.map(least)) - least(column));
  });
  expect(short, 'px the controls’ column reports too little').toBeLessThanOrEqual(0);
}

// Between rounds with long names (the demo match's): the console fits again, its buttons keep
// their words on one line, the recap stays beside the standings and nothing scrolls (played match
// of 2026-12-13: the controls' column was squeezed to one word a line).
async function checkPauseColumns(host: Page, watcher: Page): Promise<void> {
  await drawToPause(host);
  await atSize(host, DESKTOPS[0].size);
  await longNames(host);
  await atSize(host, { width: 1280, height: 663 });
  await settled(async () => {
    const found = await host.evaluate(() => {
      const lines = (el: Element): number => {
        const range = document.createRange();
        range.selectNodeContents(el);
        return new Set([...range.getClientRects()].map((r) => Math.round(r.top / 8))).size;
      };
      const right = (selector: string): number =>
        Math.max(
          ...[...document.querySelectorAll(selector)].map((el) => el.getBoundingClientRect().right),
        );
      const standings = document.querySelector('.host-side')?.getBoundingClientRect();
      return {
        wrapped: [...document.querySelectorAll('.host-controls button')]
          .filter((b) => lines(b) > 1)
          .map((b) => b.textContent),
        // A recap row is one line where the column has room: its points beside its name.
        // Only the current card is in the layout; the others have no box (owner answer of 2026-12-15).
        broken: [...document.querySelectorAll('.interlude .rank-row')].filter((row) => {
          if (row.getClientRects().length === 0) return false;
          const name = row.querySelector('.rank-name')?.getBoundingClientRect();
          return (
            (row.querySelector('.rank-note')?.getBoundingClientRect().top ?? 0) >=
            (name?.bottom ?? 0)
          );
        }).length,
        pageScroll: document.documentElement.scrollHeight - window.innerHeight,
        past: Math.round((standings?.right ?? 0) - window.innerWidth),
        over: Math.round(right('.interlude .rank-note') - (standings?.left ?? 0)),
      };
    });
    expect(found.wrapped, 'console buttons on more than one line').toEqual([]);
    expect(found.broken, 'recap rows on two lines').toBe(0);
    expect(found.pageScroll, 'page scroll between rounds').toBeLessThanOrEqual(0);
    expect(found.past, 'standings past the window').toBeLessThanOrEqual(0);
    expect(found.over, 'recap under the standings').toBeLessThanOrEqual(0);
  });
  await checkControlsSayTheirWidth(host);
  await checkWatcherPause(watcher);
}

const CASES = [
  { gameType: 'royale', players: 11 },
  { gameType: 'royale', players: 40 },
  { gameType: 'classic', players: 11 },
] as const;

for (const { gameType, players } of CASES) {
  test(`no page scroll during a ${gameType} round with ${String(players)} players`, async ({
    browser,
  }, info) => {
    // Three signed-in tabs at five sizes: WebKit needs the time.
    test.setTimeout(480_000);
    const host = await (await browser.newContext()).newPage();
    await signIn(host, 'host');
    const code = await hostMatch(host, {
      title: 'Fit check',
      gameType,
      drawMode: 'host',
      missed: 'autoMarkAfter',
      maxPlayers: players,
      // The checks between rounds take longer than a timed pause.
      pause: 'host',
    });
    try {
      // The host plays along, as the owner does in a test match.
      expect((await post(host, `/api/v1/matches/${code}/join`, {})).status()).toBe(204);
      await fillAndStart(host, players);
      await drawNext(host);
      await drawNext(host);
      await drawNext(host);
      const label = `${gameType} ${String(players)}`;
      await checkDesktops(host, 'console', label);
      await checkRowsSayTheirWidth(host);
      await checkConsoleWords(host, gameType);
      if (gameType === 'royale') await checkGrownPatterns(host, '.host-patterns li');
      const player = await (await browser.newContext()).newPage();
      await signIn(player, 'host');
      if (gameType === 'royale') await withEffects(player);
      await player.goto(`/#/match/${code}`);
      await expect(player.getByTestId('arena')).toBeVisible({ timeout: 20_000 });
      if (gameType === 'royale') await expect(player.getByTestId('effect-growth')).toBeVisible();
      await checkDesktops(player, 'player', label);
      await checkBallsRound(player);
      const watcher = await (await browser.newContext()).newPage();
      await signIn(watcher, 'player-1');
      await watcher.goto(`/#/match/${code}`);
      await expect(watcher.getByTestId('watch-cards')).toBeVisible({ timeout: 20_000 });
      await checkDesktops(watcher, 'spectator', label);
      if (gameType === 'royale')
        await checkGrownPatterns(watcher, '[data-testid="patterns-panel"] li');
      await checkPhone(player, 'player', label);
      await checkPhone(watcher, 'spectator', label);
      if (info.project.name === 'chromium' && gameType === 'royale' && players === 11) {
        for (const { name, size } of [...DESKTOPS, PHONE]) {
          await atSize(player, size);
          await captureThemes(player, SHOTS_DIR, `player-fit-${name}`);
        }
      }
      if (gameType === 'royale' && players === 11) await checkPauseColumns(host, watcher);
    } finally {
      await stopMatch(host, code);
    }
  });
}

// Phones, the host console on a phone and larger fonts (fit audit §5 item 8; owner decisions
// of 2026-11-20). Every size at the root font of 16, 20 and 24 px (100, 125, 150 %).
const SMALL = [
  { name: '360x640', size: { width: 360, height: 640 } },
  { name: '390x844', size: { width: 390, height: 844 } },
  { name: '1280x720', size: { width: 1280, height: 720 } },
] as const;
const FONTS = [16, 20, 24] as const;

// What must be whole in the window: on a phone at the default font the ball, the drawn
// numbers and the card(s) or Draw next; on a desktop at every font the ball, the numbers and
// the cards' box (at a large font the cards scroll inside it) or Draw next, no page scroll.
function keysFor(screen: keyof typeof SCREENS, desktop: boolean): Record<string, string> {
  const keys = Object.entries(SCREENS[screen]).slice(0, 3);
  if (!desktop || screen === 'console') return Object.fromEntries(keys);
  return Object.fromEntries([...keys.slice(0, 2), ['cards box', '.arena-cards']]);
}

async function atFont(page: Page, px: number): Promise<void> {
  await page.evaluate((font) => {
    document.documentElement.style.fontSize = font === 16 ? '' : `${String(font)}px`;
  }, px);
}

// No text and no card number below 14 px × the font scale (the kit's floor), nothing cut,
// covered or wider than the window (./acceptance/fitProbe); the key parts in view.
async function checkFit(page: Page, screen: keyof typeof SCREENS): Promise<void> {
  for (const { name, size } of SMALL) {
    for (const font of FONTS) {
      await atSize(page, size);
      await atFont(page, font);
      const what = `${screen} ${name} at ${String(font)} px`;
      await settled(async () => {
        // The kit's view (useDockView, in root-font steps since v0.59.0, K167): the same window is the
        // phone layout at a large font.
        const desktop =
          (await page.evaluate(() => document.documentElement.dataset['skView'])) === 'desktop';
        const p = await probe(page);
        expect(p.smallText, `${what}: text below 14 px`).toEqual([]);
        expect(p.smallCells, `${what}: card numbers below 14 px`).toEqual([]);
        expect(p.cut, `${what}: text cut`).toEqual([]);
        expect(p.overlaps, `${what}: text covered`).toEqual([]);
        expect(p.hScroll, `${what}: no sideways scroll`).toBe(false);
        if (!desktop && font !== 16) return;
        const report = await layoutReport(page, keysFor(screen, desktop));
        if (desktop) expectInWindow(report, what);
        else expectBoxesInWindow(report, what);
      });
    }
  }
  await atFont(page, 16);
}

// The watched cards' number grids line up in each row, also when one heading is long: the
// first card's name is set to 24 characters (the longest a name may be) for the measurement.
// Returns the rows whose grids start at different heights (empty when they line up).
const misalignedGridRows = (page: Page) =>
  page.evaluate(() => {
    const cards = [
      ...document.querySelectorAll<HTMLElement>('[data-testid^="watch-card-"]'),
    ].filter((c) => c.checkVisibility());
    const name = cards[0]?.querySelector('.watch-name__text');
    const before = name?.textContent ?? '';
    if (name) name.textContent = 'a-very-long-name-24chr';
    const rows = new Map<number, number[]>();
    for (const card of cards) {
      const grid = card.querySelector(':scope > div > div');
      const top = Math.round(card.getBoundingClientRect().top);
      rows.set(top, [...(rows.get(top) ?? []), grid?.getBoundingClientRect().top ?? -1]);
    }
    if (name) name.textContent = before;
    return [...rows.values()]
      .filter((tops) => Math.max(...tops) - Math.min(...tops) > 1)
      .map((tops) => tops.map(Math.round));
  });

test('round screens on phones and at large fonts: in view, nothing small or cut', async ({
  browser,
}, info) => {
  // The rules are CSS: one engine measures them (WebKit runs the phone checks above).
  test.skip(info.project.name !== 'chromium', 'Chromium only');
  test.setTimeout(300_000);
  const host = await (await browser.newContext()).newPage();
  await signIn(host, 'host');
  const code = await hostMatch(host, {
    title: 'Fit check',
    gameType: 'royale',
    drawMode: 'host',
    missed: 'autoMarkAfter',
    maxPlayers: 11,
  });
  try {
    expect((await post(host, `/api/v1/matches/${code}/join`, {})).status()).toBe(204);
    await fillAndStart(host, 11);
    for (let i = 0; i < 3; i += 1) await drawNext(host);
    await checkFit(host, 'console');
    const player = await (await browser.newContext()).newPage();
    await signIn(player, 'host');
    await withEffects(player);
    await player.goto(`/#/match/${code}`);
    await expect(player.getByTestId('effect-growth')).toBeVisible({ timeout: 20_000 });
    await checkFit(player, 'player');
    const watcher = await (await browser.newContext()).newPage();
    await signIn(watcher, 'player-1');
    await watcher.goto(`/#/match/${code}`);
    await expect(watcher.getByTestId('watch-cards')).toBeVisible({ timeout: 20_000 });
    await checkFit(watcher, 'spectator');
    for (const { size } of SMALL.filter((x) => x.name !== '360x640')) {
      await atSize(watcher, size);
      await settled(async () => {
        expect(
          await misalignedGridRows(watcher),
          `${String(size.width)} px: grids in a row`,
        ).toEqual([]);
      });
    }
  } finally {
    await stopMatch(host, code);
  }
});
