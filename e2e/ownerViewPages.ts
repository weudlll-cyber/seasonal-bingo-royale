/**
 * @file   e2e/ownerViewPages.ts
 * @module e2e
 * @brief  The owner's view as pages: the preview with its bar at 150 %, and plain windows.
 *
 * Responsibility: opens a member twice: in the kit's preview page WITH its "Seeing the game as" bar
 *                 and "Coming soon" button (Chrome at devicePixelRatio 1.5, the game in the preview's
 *                 frame), and in the game's own page (devicePixelRatio 1); sends both to a match or
 *                 the lobby; and runs the "no unwanted scroll" check of ./acceptance/noScroll at
 *                 every window of the owner's view, on every card of a round recap, collecting
 *                 findings as one line each ("phase | role | window | what"). With SBR_SHOTS_DIR it also
 *                 takes the review pictures of each phase, role and window (never committed).
 * Depends on:     @playwright/test, ./acceptance/noScroll, ./ownPorts.mjs
 * Used by:        ./ownerView.spec
 * Spec:           docs/concepts/arena-look.md "The scroll rule of 2026-12-10"
 */
import { mkdirSync } from 'node:fs';
import path from 'node:path';

import type { APIRequestContext, Browser, Frame, Page } from '@playwright/test';

import { pageScrolls, unwantedScroll } from './acceptance/noScroll.js';
import { SITE_ORIGIN } from './ownPorts.mjs';

export const ORIGIN = process.env['SBR_PREVIEW_ORIGIN'] ?? SITE_ORIGIN;
export const GAME = `${ORIGIN}/games/bingo/`;
export const API = `${GAME}api/v1`;

export interface ViewWindow {
  readonly width: number;
  readonly height: number;
  // True: the preview page with its bar at 150 %, as the owner sees the game on his PC.
  readonly bar: boolean;
}

// Maximised Chrome at 150 % on a 1920x1080 and a 1920x1200 screen (CSS px of the content area, as
// the kit uses them), then the plain windows without the bar.
export const OWNER_WINDOWS: readonly ViewWindow[] = [
  { width: 1280, height: 630, bar: true },
  { width: 1279, height: 663, bar: true },
];
export const PLAIN_WINDOWS: readonly ViewWindow[] = [
  { width: 1024, height: 600, bar: false },
  { width: 1280, height: 720, bar: false },
  { width: 1366, height: 768, bar: false },
  { width: 1920, height: 950, bar: false },
];

export interface Role {
  readonly name: string;
  readonly member: number;
  readonly api: APIRequestContext;
  readonly bar: Page;
  readonly plain: Page;
}

// A member in both pages. The kit's login hand-over signs them in (the preview's `?as=`).
export async function openRole(browser: Browser, name: string, member: number): Promise<Role> {
  const options = { viewport: { width: 1280, height: 630 }, reducedMotion: 'reduce' } as const;
  const barContext = await browser.newContext({ ...options, deviceScaleFactor: 1.5 });
  const bar = await barContext.newPage();
  await bar.goto(`${ORIGIN}/preview/?as=${String(member)}`);
  await bar.locator('iframe[name="game"]').waitFor();
  const plainContext = await browser.newContext({
    ...options,
    viewport: { width: 1280, height: 720 },
  });
  const plain = await plainContext.newPage();
  await plain.goto(`${ORIGIN}/login?next=%2Fgames%2Fbingo%2Fauth%2Fwebsite&as=${String(member)}`);
  await plain.waitForURL(`${GAME}**`);
  return { name, member, api: plainContext.request, bar, plain };
}

const frameOf = (page: Page): Frame => {
  const frame = page.frame({ name: 'game' });
  if (frame === null) throw new Error('the preview page has no game frame');
  return frame;
};

// Both pages of a role to a route of the game ("#/match/CODE", "#/host/CODE" or "#/").
export async function goTo(role: Role, hash: string): Promise<void> {
  await frameOf(role.bar).evaluate((h) => {
    window.location.hash = h;
  }, hash);
  await role.plain.evaluate((h) => {
    window.location.hash = h;
  }, hash);
}

// The recap's cards, when a round recap is on screen: how many, and the name of the one shown.
async function recapCards(target: Page | Frame): Promise<number> {
  return target.evaluate(() => {
    const step = document.querySelector('[data-testid="interlude-step"]')?.textContent ?? '';
    return Number(/(\d+)\D*$/.exec(step)?.[1] ?? 0);
  });
}

const cardName = (target: Page | Frame): Promise<string> =>
  target.evaluate(
    () =>
      document.querySelector('[data-testid^="interlude-card-"]')?.getAttribute('data-testid') ?? '',
  );

// Waits until the screen has settled after a resize or a change: the kit's fit scale and the size of
// the content stay the same over two looks 250 ms apart (at most 5 s).
async function settle(page: Page, target: Page | Frame): Promise<void> {
  const look = () =>
    target.evaluate(() => {
      const root = document.querySelector<HTMLElement>('[data-sk-fit-scale]');
      const main = document.querySelector('.sk-docked-main');
      return `${root?.dataset['skFitScale'] ?? ''} ${String(root?.scrollHeight ?? 0)} ${String(main?.scrollHeight ?? 0)} ${String(innerWidth)}x${String(innerHeight)}`;
    });
  let before = '';
  for (let i = 0; i < 20; i += 1) {
    await page.waitForTimeout(250);
    const now = await look();
    if (now === before) return;
    before = now;
  }
}

// The window of a role at a size, as the owner has it: the game loaded again at that size (a resize
// that grows the box left the kit's fit at scale 1 once, 1280x630 -> 1279x663; kit finding in
// docs/MORNING.md), and settled.
async function openWindow(
  role: Role,
  win: ViewWindow,
): Promise<{ page: Page; target: Page | Frame }> {
  const page = win.bar ? role.bar : role.plain;
  await page.setViewportSize({ width: win.width, height: win.height });
  const target = win.bar ? frameOf(page) : page;
  await target.evaluate(() => {
    window.location.reload();
  });
  await page.waitForTimeout(1500);
  await settle(page, target);
  return { page, target };
}

// What a finding needs to be traced (an intermittent scroll of a timed match): the kit's fit and the
// boxes it measures, the parts mounted together, pictures and fonts still loading, running animations.
function diagnose(target: Page | Frame): Promise<string> {
  return target.evaluate(() => {
    const size = (el: Element | null): string =>
      el === null ? '-' : `${String(el.scrollHeight)}/${String(el.clientHeight)}`;
    // The kit's "More below" strip: the box's mark (`data-sk-scrolls`) and its bottom border.
    const strip = (el: Element | null): string =>
      el === null
        ? '-'
        : `${el.getAttribute('data-sk-scrolls') ?? '-'}/${getComputedStyle(el).borderBottomWidth}`;
    const rows = (sel: string): string => {
      const box = document.querySelector(sel)?.getBoundingClientRect();
      return box === undefined ? '-' : `${box.top.toFixed(1)}-${box.bottom.toFixed(1)}`;
    };
    const heights = (sel: string): string =>
      Array.from(document.querySelectorAll(sel), (el) =>
        String(Math.round(el.getBoundingClientRect().height * 10) / 10),
      ).join(' ');
    // The elements that end below the docked area (what makes it scroll), the lowest first.
    const edge = document.querySelector('.sk-docked-main')?.getBoundingClientRect().bottom ?? 0;
    const past = Array.from(document.querySelectorAll('.sk-docked-main *'))
      .map((el) => ({ el, bottom: el.getBoundingClientRect().bottom }))
      .filter((item) => item.bottom > edge + 1)
      .sort((a, b) => b.bottom - a.bottom)
      .slice(0, 4)
      .map(
        (item) =>
          `${item.el.tagName}.${(item.el.getAttribute('class') ?? '').slice(0, 24)}+${String(Math.round(item.bottom - edge))}`,
      )
      .join(' ');
    const root = document.querySelector<HTMLElement>('[data-sk-fit-scale]');
    const main = document.querySelector('.sk-docked-main');
    const kids = Array.from(main?.children ?? [], (el) =>
      String(Math.round(el.getBoundingClientRect().height)),
    );
    const parts = ['.interlude', '.wide-grid', '.wide-col', '.watch-grid', '.final-list'].map(
      (sel) => `${sel}=${String(document.querySelectorAll(sel).length)}`,
    );
    return [
      `fit=${root?.dataset['skFitScale'] ?? '-'}`,
      `root=${size(root)}`,
      `main=${size(main)}`,
      `kids[${kids.join(' ')}]`,
      parts.join(' '),
      `imgLoading=${String(Array.from(document.images).filter((img) => !img.complete).length)}`,
      `drum=${rows('.arena-machine .machine')} caption=${rows('.last-numbers .sk-caption')} last=${rows('.last-numbers')} cardRows=${String(new Set([...document.querySelectorAll('.watch-card')].map((c) => Math.round(c.getBoundingClientRect().top))).size)}`,
      `colsH[${heights('.wide-grid, .wide-col')}] cardsH[${heights('.watch-card')}] headsH[${heights('.watch-head')}]`,
      `past[${past}]`,
      // The kit's "More below" strip is the scroll box's own bottom border: whether it is on (latched) and
      // how high, on the docked box and on the fitted root.
      `strip main=${strip(main)} root=${strip(root)}`,
      `fonts=${document.fonts.status}`,
      `anims=${String(document.getAnimations().length)}`,
    ].join(' ');
  });
}

// One window of one role: the findings on the page, and on every card of a recap.
async function checkWindow(
  role: Role,
  win: ViewWindow,
  phase: string,
  found: string[],
): Promise<void> {
  const { page, target } = await openWindow(role, win);
  const cards = await recapCards(target);
  // A recap's cards are walked below, so its picture is the first card's; any other window is checked
  // first and photographed after (a picture taken before the checks once met a fit left at 0.98).
  if (cards > 1) await shoot({ role, win, phase, page, target });
  const label = `${phase} | ${role.name} | ${String(win.width)}x${String(win.height)}${win.bar ? ' bar150' : ''}`;
  for (let card = 0; card < Math.max(1, cards); card += 1) {
    const what = [...(await unwantedScroll(target))];
    if (win.bar) what.push(...(await pageScrolls(page)).map((line) => `outer ${line}`));
    const at = cards > 0 ? ` | ${await cardName(target)}` : '';
    for (const line of what) {
      found.push(`${label}${at} | ${line}`);
    }
    if (what.length > 0) found.push(`${label}${at} | trace ${await diagnose(target)}`);
    if (cards > 1) {
      await target
        .getByTestId('interlude-next')
        .click({ trial: false, timeout: 1500 })
        .catch(() => undefined);
      await page.waitForTimeout(300);
    }
  }
  if (cards <= 1) await shoot({ role, win, phase, page, target });
}

// Review pictures of the phase (SBR_SHOTS_DIR=<folder>): one folder per phase, a name of phase, role and
// window, light; the preview page with its bar for the owner's windows, the plain page for 1024x600 and
// 1920x950; and the player at a 32 px root font (1280x720). Nothing is taken without the variable.
async function shoot(shown: {
  readonly role: Role;
  readonly win: ViewWindow;
  readonly phase: string;
  readonly page: Page;
  readonly target: Page | Frame;
}): Promise<void> {
  const { role, win, phase, page, target } = shown;
  const dir = process.env['SBR_SHOTS_DIR'];
  const wanted = win.bar || (win.width === 1024 && win.height === 600) || win.width === 1920;
  const big = role.name === 'in' && win.width === 1280 && win.height === 720;
  if (dir === undefined || !(wanted || big)) return;
  mkdirSync(path.join(dir, phase), { recursive: true });
  const name = `${phase}-${role.name}-${String(win.width)}x${String(win.height)}${win.bar ? '-at150' : ''}`;
  if (wanted) await page.screenshot({ path: path.join(dir, phase, `${name}-light.png`) });
  if (big) {
    await target.evaluate(() => {
      document.documentElement.style.fontSize = '32px';
    });
    await page.waitForTimeout(900);
    await page.screenshot({ path: path.join(dir, phase, `${name}-32px-light.png`) });
    // Back to the page's own font: the checks of the windows that follow must see the page as it is.
    await target.evaluate(() => {
      document.documentElement.style.fontSize = '';
    });
    await page.waitForTimeout(400);
  }
}

// Every window of the owner's view for each role, at the phase the match is in now.
export async function checkPhase(
  roles: readonly Role[],
  phase: string,
  found: string[],
  windows = [...OWNER_WINDOWS, ...PLAIN_WINDOWS],
): Promise<void> {
  for (const role of roles) {
    for (const win of windows) await checkWindow(role, win, phase, found);
  }
}
