/**
 * @file   e2e/acceptance/kitSweep.ts
 * @module e2e/acceptance
 * @brief  The kit's sweep over a screen as it stands, with Bingo's edges and floors, collected
 *         not thrown.
 *
 * Responsibility: look at one screen with the kit's `sweep`: its default walk (K128, K129) and Bingo's
 *                 `edges` (the owner's window and one size just below every width and height
 *                 where the layout switches: the kit's switch points, K129, K155); the kit's probe,
 *                 told what is meant (the sizes that follow their component, the development
 *                 badge over the test page's text); axe (WCAG 2 A and AA; the website's
 *                 chat page in its frame left out), Bingo's text floor and overlap check
 *                 (./fitProbe), and on a match screen or a lobby in a desktop window at 16 px that
 *                 neither the page nor the game area scrolls (K127). The owner's floors: the
 *                 standings' first 3 whole, the spectator's four cards whole at every size
 *                 (owner decision of 2026-12-16), the docked result at least 7 places at 1280×720 (K116), where the log
 *                 also says whether the "Out of the match" divider fell within them. The screen
 *                 keeps its state (only scrolled to the top); the interlude screens are looked at
 *                 as they are (the kit's axe waits out a fade, v0.47.0). Findings go to reports/logs/<tag>-kit-sweep.log, one a
 *                 line, so one run sees every screen; a look that shows a sideways scroll, a scrolling
 *                 arena or a sign box sticking out adds a "HINT" note naming the parts (./sweepHints). A re-check after a fix is narrowed:
 *                 SBR_SWEEP_SCREENS names the screens, SBR_SWEEP_SIZES the sizes (light only),
 *                 SBR_SWEEP_FONTS the root fonts, SBR_SWEEP_DPR the pixel ratio of the
 *                 browser contexts, SBR_SWEEP_CHECKS the kit's `checks`
 *                 (probe, floors, axe, contrast: "probe,floors,axe" for a size or spacing fix,
 *                 "contrast" for a colour fix; Bingo's own rules ride on axe). With
 *                 SBR_SCAN=1 a screen is only scanned for boxes that scroll (./scrollScan).
 * Depends on:     node:fs, node:path, @axe-core/playwright, @playwright/test,
 *                 @seasonal/kit/testing, ../devStack, ./fitProbe, ./scrollScan, ./sweepHints
 * Used by:        ./fitAudit.spec (the log's start and end too), ./websiteSweep
 * Spec:           docs/spec/12-testing-strategy.md §4; docs/concepts/fit-audit.md §11
 */
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import {
  axeFinder,
  setTheme,
  sweep,
  type AxeFinder,
  type Check,
  type Size,
  type VisibleFloor,
} from '@seasonal/kit/testing';

import { REPO_ROOT } from '../devStack.js';
import { ARENA_MOTION } from './arenaMotion.js';
import { probe } from './fitProbe.js';
import { fitSettled, hintsOf } from './sweepHints.js';
import { TEXT_SIZES } from './kitSweepParts.js';
import { SCAN, scanScreen } from './scrollScan.js';

const sizeOf = (name: string): Size => {
  const [width = 0, height = 0] = name.split('x').map(Number);
  return { width, height };
};

// The owner's window (1920×1080 at 150 % without the browser's bars) and one size just below
// each switch of the layout (the tighter side, K129), all the kit's since K155 (2026-12-08): the
// desktop view from 900 wide and the header's account chip under 1600. The chat strip's height
// has no step at 760 px any more (one property at every height, kit v0.58.0, K159).
const OWNER = sizeOf('1278x629');
const EDGES = [OWNER, ...['899x600', '1599x950'].map(sizeOf)];

const listOf = (name: string): string[] | null => {
  const value = process.env[name];
  return value === undefined || value === '' ? null : value.split(',');
};
const ONLY_SCREENS = listOf('SBR_SWEEP_SCREENS');
const ONLY_SIZES = listOf('SBR_SWEEP_SIZES')?.map(sizeOf) ?? null;
const FONTS = listOf('SBR_SWEEP_FONTS')?.map(Number);
// The pixel ratio of the audit's browser contexts: 1.5 for the owner's Windows 150 % windows
// (1280x630 and 1279x663; the kit's must-fit windows, v0.60.0), else 1.
export const SWEEP_DPR = Number(process.env['SBR_SWEEP_DPR'] ?? 1);
const CHECKS = listOf('SBR_SWEEP_CHECKS') as Check[] | null;
const LOG = path.join(
  REPO_ROOT,
  'reports',
  'logs',
  `${process.env['SBR_FIT_TAG'] ?? 'fit'}-kit-sweep.log`,
);

// The website's chat page in its frame is left out of axe.
const CHAT = '[data-testid="chat-frame"]';
const standard = axeFinder(AxeBuilder, { exclude: [CHAT] });

// A new run starts a new log.
export function resetSweepLog(): void {
  mkdirSync(path.dirname(LOG), { recursive: true });
  writeFileSync(LOG, '');
}

// What the run found: every line of the log that is not a "SEEN", "DIVIDER" or "HINT" note. The sweep
// collects its findings instead of throwing, so one run sees every screen; the last test of the
// audit fails on them (the nightly workflow goes red, .github/workflows/sweep.yml).
export function sweepFindings(): string[] {
  if (!existsSync(LOG)) return [];
  return readFileSync(LOG, 'utf8')
    .split('\n')
    .filter((line) => line !== '' && !/^(SEEN|DIVIDER|HINT) /.test(line));
}

// The screens meant to fit (K127): every match screen; the lobby scrolls as a page (owner decision
// of 2026-12-06), the pages without a match like any page.
const FITS = /waiting-room|royale|classic|round|spectator|interlude|results/;

// Such a screen in a desktop window at 16 px: neither the page nor the game area scrolls; the
// lobby's game area may, its page never (owner decision of 2026-12-06).
async function scrollLines(page: Page, screen: string): Promise<string[]> {
  const { width = 0, height = 0 } = page.viewportSize() ?? {};
  const lobby = /^website-.*lobby/.test(screen);
  // The kit's desktop view (useDockView): 900 wide and landscape.
  if (width < 900 || height > width || !(FITS.test(screen) || lobby)) return [];
  const scrolls = await page.evaluate(() => {
    if (getComputedStyle(document.documentElement).fontSize !== '16px') return [];
    const over = (el: Element | null, name: string) =>
      el === null || el.scrollHeight - el.clientHeight <= 1
        ? []
        : [`window: ${name} scrolls by ${String(el.scrollHeight - el.clientHeight)} px`];
    return [
      ...over(document.scrollingElement, 'the page'),
      ...over(document.querySelector('.sk-docked-main'), 'the game area'),
    ];
  });
  return lobby ? scrolls.filter((line) => line.includes('the page')) : scrolls;
}

// The development badge may lie over the test page's text (owner decision of 2026-11-30): it is
// fixed (08 §1.1) and in no production build; elsewhere a cover by it is a finding. Told to the
// kit's probe (`intendedOverlaps`, read by its cover check since v0.64.0) and to Bingo's rule below.
// The probe names what a part covers by its nearest test id: the test page's choice of game has its
// own (nightly sweep of 2026-12-17, 320x568 at 32 px).
const BADGE_OVER_TEXT = ['test-page', 'choose-play'].map((part) => ({
  control: '[data-testid="dev-badge"]',
  over: `[data-testid="${part}"]`,
  decision: 'owner decision of 2026-11-30',
}));
const badgeOnTestPage = (screen: string, o: { a: string; b: string }): boolean =>
  screen.endsWith('-quicktest') && `${o.a} ${o.b}`.includes('[data-testid="dev-badge"]');

// The header's open menu is a panel over the page (owner-accepted, fit-audit.md §14: under the
// open menu the page counts as covered; kit css/header.css): on that screen no text of the page
// below counts as covered by it. Anything else on the screen is still judged.
const menuOverPage = (screen: string): boolean => screen.endsWith('-header-menu');

// The screen's axe run (the kit's rules; a narrowed re-check's `checks` may cut it to contrast),
// then Bingo's own rules (the sweep takes one finder).
const finderOf = (screen: string): AxeFinder => {
  return async (page) => {
    const own = await probe(page);
    return [
      ...(await scrollLines(page, screen)),
      ...(await standard(page)),
      ...own.smallText.map((t) => `text below 14 px: ${t.sel} "${t.text}" ${String(t.px)} px`),
      ...own.overlaps
        .filter((o) => !badgeOnTestPage(screen, o) && !menuOverPage(screen))
        .map((o) => `text covered: ${o.a} / ${o.b}`),
    ];
  };
};

const DESKTOPS = ['1920x950', '1280x720', '1024x600', '1278x629'].map(sizeOf);

// The owner's floors, each with the screens it speaks of.
const FLOORS: readonly (VisibleFloor & { readonly on: RegExp })[] = [
  {
    on: /console-round|player-royale|player-classic|(?<!results-)spectator|interlude/,
    selector: '.standings-panel .rank-list > .rank-row',
    least: 3,
    first: true,
    decision: 'owner decision of 2026-11-28',
    sizes: DESKTOPS,
  },
  {
    // The lobby: its first two match entries whole at every size, with the dock.
    on: /lobby-open/,
    selector: '[data-testid="lobby-list"] > .lobby-item',
    least: 2,
    first: true,
    decision: 'owner decision of 2026-12-06',
    sizes: DESKTOPS,
  },
  {
    // The top 4 in a round and between rounds (a followed card stands alone).
    on: /spectator-4|interlude-spectator/,
    selector: '[data-testid="watch-cards"] .watch-card',
    least: 4,
    decision: 'owner decision of 2026-12-16',
  },
  {
    on: /^website-results-/,
    selector: '.sk-result .rank-row',
    least: 7,
    // The first 7 places, counted after the result's own scroller has brought them into view
    // (kit v0.50.1, K138): a game's floor above the kit's 3. The kit's own check of the first 3
    // places (K138, a panel result too since v0.52.1) runs at every size and font on any screen
    // with a `first` floor, so this one declaration brings it to the result screens.
    first: true,
    decision: 'owner decision of 2026-11-24',
    sizes: [sizeOf('1280x720')],
  },
];

const walked = (size: Size) =>
  ONLY_SIZES?.some((s) => s.width === size.width && s.height === size.height) ?? true;

// The floors of a screen that this run can check.
const floorsOf = (screen: string): VisibleFloor[] =>
  FLOORS.filter((f) => f.on.test(screen)).flatMap(({ on: _on, sizes = [], ...floor }) => {
    const seen = sizes.filter(walked);
    return seen.length === 0 || FONTS?.includes(16) === false ? [] : [{ ...floor, sizes: seen }];
  });

// The 7 places' hard case is a result whose "Out of the match" divider stands within them;
// answers whether this one does. The match's seed is the server's, so the log says which case
// each result screen showed.
export async function dividerWithinFloor(page: Page, screen: string): Promise<boolean> {
  const before = await page.evaluate(() => {
    const parts = [...document.querySelectorAll('.sk-result :is(.rank-row, .rank-divider)')];
    return parts.findIndex((part) => part.classList.contains('rank-divider'));
  });
  const within = before > 0 && before < 7;
  const place = before < 0 ? 'no divider' : `divider after place ${String(before)}`;
  mkdirSync(path.dirname(LOG), { recursive: true });
  appendFileSync(
    LOG,
    `DIVIDER ${screen}: ${place} (${within ? 'within' : 'NOT within'} the first 7)\n`,
  );
  return within;
}

const toTop = (page: Page) =>
  page.evaluate(() => {
    window.scrollTo(0, 0);
    for (const area of document.querySelectorAll('.sk-docked-main')) area.scrollTop = 0;
  });

// Where the header is folded, its menu opened; else the page from the top.
export async function openMenu(page: Page): Promise<void> {
  await toTop(page);
  const button = page.getByRole('button', { name: 'Menu', exact: true });
  if (!(await button.isVisible())) return;
  if ((await button.getAttribute('aria-expanded')) !== 'true') await button.click();
}

export async function kitLooks(
  page: Page,
  screen: string,
  open: (shown: Page) => Promise<unknown> = toTop,
): Promise<void> {
  // Narrowed by the full name, its mode included ("website-results-player").
  if (ONLY_SCREENS !== null && !ONLY_SCREENS.includes(screen)) return;
  if (SCAN) {
    await open(page);
    await scanScreen(page, screen);
    return;
  }
  mkdirSync(path.dirname(LOG), { recursive: true });
  // The screen as the sweep opens it; where it is suspicious, a "HINT" note names the parts
  // (./sweepHints), which are no finding but say what a finding of this run stood on.
  const shown = async (at: Page) => {
    await open(at);
    await fitSettled(at);
    const hints = await hintsOf(at);
    if (hints.length === 0) return;
    const notes = hints.map((h) => `HINT ${screen} ${h}`);
    appendFileSync(LOG, `${notes.join('\n')}\n`);
    // Also in the run's own output, where a run on GitHub can be read without its artifacts.
    for (const note of notes) console.log(note);
  };
  try {
    const floors = floorsOf(screen);
    if (screen.startsWith('website-results-')) await dividerWithinFloor(page, screen);
    const named = {
      name: screen,
      open: shown,
      floors,
      intendedMotion: ARENA_MOTION,
      ...(screen.endsWith('-quicktest') ? { intendedOverlaps: BADGE_OVER_TEXT } : {}),
    };
    const looks = await sweep(page, [named], {
      axe: finderOf(screen),
      intendedTextSizes: TEXT_SIZES,
      ...(ONLY_SIZES === null ? { edges: EDGES } : { sizes: ONLY_SIZES, themes: ['light'] }),
      ...(FONTS === undefined ? {} : { fonts: FONTS }),
      ...(CHECKS === null ? {} : { checks: CHECKS }),
    });
    appendFileSync(LOG, `SEEN ${screen}: ${String(looks)} looks, no finding\n`);
  } catch (error) {
    appendFileSync(LOG, `${error instanceof Error ? error.message : String(error)}\n`);
  } finally {
    await page.evaluate(() => {
      document.documentElement.style.fontSize = '';
    });
    await setTheme(page, 'light');
    await page.setViewportSize({ width: 1280, height: 720 });
  }
}
