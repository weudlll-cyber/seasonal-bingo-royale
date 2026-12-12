/**
 * @file   e2e/seasonIcons.spec.ts
 * @module e2e
 * @brief  A season cell's icon never covers its number, on every card type and size.
 *
 * Responsibility: in a running royale round (the host plays along; 11 players, three draws) the
 *                 host's own card on the player screen and the watched cards on a spectator's
 *                 screen are measured at the picture review's six sizes (1280x720, 1278x629,
 *                 1366x768, 1920x950, 1915x1008, 390x844) and 1280x720 at a 24 px root
 *                 font: per season cell, the box of its icon (the badge on the small cards, the
 *                 icon under the number on the own card) must not intersect the box of the
 *                 rendered number text (a Range over its text node). Owner finding of 2026-12-07:
 *                 the badge covered the second digit ("3?", "4?"). Every marked cell's check badge
 *                 (its `::after`, on the own card: the watched cards wear none) is measured the
 *                 same way against its number or star (owner finding of 2026-12-07, the same day).
 *                 The watched cards' cells are round, their balls and rings 1:1 within 5 % and
 *                 no smaller than their numbers' text boxes (./roundCells; picture review of
 *                 2026-12-08). Chromium only (CSS rules, one engine measures them). Match
 *                 aborted afterwards, also on failure.
 * Depends on:     @playwright/test, ./realGame, ./layoutChecks, ./roundCells
 * Spec:           docs/concepts/arena-look.md "Season cells"; docs/spec/01-game-design.md §13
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
import { settled } from './layoutChecks.js';
import { roundCellFaults } from './roundCells.js';

// The six sizes of the picture review (2026-12-08) and one large root font.
const VIEWS = [
  { name: '1280x720', size: { width: 1280, height: 720 }, font: 16 },
  { name: '1278x629', size: { width: 1278, height: 629 }, font: 16 },
  { name: '1366x768', size: { width: 1366, height: 768 }, font: 16 },
  { name: '1920x950', size: { width: 1920, height: 950 }, font: 16 },
  { name: '1915x1008', size: { width: 1915, height: 1008 }, font: 16 },
  { name: '390x844', size: { width: 390, height: 844 }, font: 16 },
  { name: '1280x720 at 24 px', size: { width: 1280, height: 720 }, font: 24 },
] as const;

test.afterEach(async ({ browser }) => {
  await closeContexts(browser);
});

interface Covered {
  readonly card: string;
  readonly number: string;
  readonly overlap: string;
}

// Every season cell of the visible cards whose icon box intersects its number's text box.
// Returns the season cells measured and the ones covered.
const coveredNumbers = (page: Page, cards: string) =>
  page.evaluate((selector) => {
    // The icon's box (the badge, or the icon under the number) and its number's text node.
    const numberOf = (icon: Element) => {
      const face = icon.parentElement;
      return [...(face?.childNodes ?? [])].find(
        (n) => n.nodeType === Node.TEXT_NODE && (n.textContent ?? '').trim() !== '',
      );
    };
    // The digits' own pixels (their ink), not the text run's box: the run's box also holds the
    // font's room above the cap height and below the baseline, which a badge a third of a small
    // ball in size at the ring's corner reaches without touching a digit (2026-12-12).
    const inkOf = (text: Node, run: DOMRect) => {
      const style = getComputedStyle(text.parentElement as Element);
      const context = document.createElement('canvas').getContext('2d') as CanvasRenderingContext2D;
      context.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
      const m = context.measureText((text.textContent ?? '').trim());
      const baseline = run.bottom - m.fontBoundingBoxDescent;
      return {
        left: run.left,
        right: run.right,
        top: baseline - m.actualBoundingBoxAscent,
        bottom: baseline + m.actualBoundingBoxDescent,
      };
    };
    const overlap = (icon: Element, text: Node) => {
      const range = document.createRange();
      range.selectNodeContents(text);
      const t = inkOf(text, range.getBoundingClientRect());
      const b = icon.getBoundingClientRect();
      const w = Math.min(t.right, b.right) - Math.max(t.left, b.left);
      const h = Math.min(t.bottom, b.bottom) - Math.max(t.top, b.top);
      return w > 0.5 && h > 0.5 ? `${w.toFixed(1)}x${h.toFixed(1)} px` : null;
    };
    const covered: Covered[] = [];
    let measured = 0;
    const cardList = [...document.querySelectorAll<HTMLElement>(selector)];
    for (const card of cardList.filter((c) => c.checkVisibility())) {
      const icons = card.querySelectorAll('.cell-season-badge, button .sk-season-icon');
      for (const icon of icons) {
        const text = numberOf(icon);
        if (text === undefined) continue;
        measured += 1;
        const hit = overlap(icon, text);
        if (hit !== null)
          covered.push({
            card: card.dataset.testid ?? card.className,
            number: text.textContent ?? '',
            overlap: hit,
          });
      }
    }
    return { measured, covered };
  }, cards);

// Every season badge of the visible cards that reaches past its own cell (a mark over the
// neighbouring ball, 2026-12-09).
const badgesOutside = (page: Page, cards: string) =>
  page.evaluate((selector) => {
    const past: string[] = [];
    for (const card of document.querySelectorAll<HTMLElement>(selector)) {
      if (!card.checkVisibility()) continue;
      for (const icon of card.querySelectorAll('.cell-season-badge')) {
        const own = icon.closest('[data-marked]');
        // A watched card's cell may stand in a wider grid column: that column is its room.
        const track = parseFloat(
          getComputedStyle(own?.parentElement ?? icon).gridTemplateColumns.split(' ')[0] ?? '',
        );
        const cell = own?.getBoundingClientRect();
        if (cell === undefined) continue;
        const b = icon.getBoundingClientRect();
        const room = track > cell.width ? (track - cell.width) / 2 : 0;
        // The square cell's corner is empty (its ball is round): a watched card's badge may stand
        // 0.07 of the cell past it at the top and the right (../game/wideCards.css).
        const corner = 0.08 * cell.width;
        const out = Math.max(
          cell.left - room - b.left,
          b.right - cell.right - room - corner,
          cell.top - b.top - corner,
          b.bottom - cell.bottom,
        );
        if (out > 0.5) past.push(`${out.toFixed(1)} px outside its cell`);
      }
    }
    return past;
  }, cards);

// Every marked cell of the visible cards whose check badge (the cell's `::after`, a box placed by
// its top and right) intersects the box of the cell's number text (owner finding of 2026-12-07:
// a check covered a number). The badge's box is computed from its resolved style.
const checksOverNumbers = (page: Page, cards: string) =>
  page.evaluate((selector) => {
    const textOf = (cell: Element) => {
      const walk = document.createTreeWalker(cell, NodeFilter.SHOW_TEXT);
      for (let n = walk.nextNode(); n !== null; n = walk.nextNode()) {
        const hidden = n.parentElement?.closest('.sbr-visually-hidden, .sk-season-icon');
        if ((n.textContent ?? '').trim() !== '' && (hidden ?? null) === null) return n;
      }
      return undefined;
    };
    const badgeOf = (cell: Element) => {
      const s = getComputedStyle(cell, '::after');
      if (s.content !== '"✓"') return null;
      const c = cell.getBoundingClientRect();
      const box = getComputedStyle(cell);
      const right = c.right - parseFloat(box.borderRightWidth) - parseFloat(s.right);
      const top = c.top + parseFloat(box.borderTopWidth) + parseFloat(s.top);
      return { left: right - parseFloat(s.width), right, top, bottom: top + parseFloat(s.height) };
    };
    const covered: string[] = [];
    let measured = 0;
    for (const card of [...document.querySelectorAll<HTMLElement>(selector)]) {
      if (!card.checkVisibility()) continue;
      for (const cell of card.querySelectorAll('button[data-marked="true"]')) {
        const badge = badgeOf(cell);
        const text = textOf(cell);
        if (badge === null || text === undefined) continue;
        measured += 1;
        const range = document.createRange();
        range.selectNodeContents(text);
        const t = range.getBoundingClientRect();
        const w = Math.min(t.right, badge.right) - Math.max(t.left, badge.left);
        const h = Math.min(t.bottom, badge.bottom) - Math.max(t.top, badge.top);
        if (w > 0.5 && h > 0.5)
          covered.push(`${text.textContent ?? ''}: ${w.toFixed(1)}x${h.toFixed(1)} px`);
      }
    }
    return { measured, covered };
  }, cards);

// `own`: the cards' cells are buttons that wear a check when marked (the own card); the watched
// cards' read-only cells show a marked number as a ball, without a check, and are round
// (./roundCells: ball box >= number box, ring 1:1 within 5 %).
async function checkCards(page: Page, cards: string, what: string, own: boolean): Promise<void> {
  for (const { name, size, font } of VIEWS) {
    await page.setViewportSize(size);
    await page.evaluate((px) => {
      document.documentElement.style.fontSize = px === 16 ? '' : `${String(px)}px`;
    }, font);
    await settled(async () => {
      const { measured, covered } = await coveredNumbers(page, cards);
      expect(measured, `${what} ${name}: season cells measured`).toBeGreaterThan(0);
      expect(covered, `${what} ${name}: icons over numbers`).toEqual([]);
      expect(await badgesOutside(page, cards), `${what} ${name}: badges past their cell`).toEqual(
        [],
      );
      if (own) {
        const checks = await checksOverNumbers(page, cards);
        expect(checks.measured, `${what} ${name}: checks measured`).toBeGreaterThan(0);
        expect(checks.covered, `${what} ${name}: checks over numbers`).toEqual([]);
        return;
      }
      const round = await roundCellFaults(page, cards);
      expect(round.balls, `${what} ${name}: marked balls measured`).toBeGreaterThan(0);
      expect(round.faults, `${what} ${name}: round cells`).toEqual([]);
    });
  }
  await page.evaluate(() => {
    document.documentElement.style.fontSize = '';
  });
}

test('a season icon or a check never covers its number, on the own and the watched cards', async ({
  browser,
}, info) => {
  test.skip(info.project.name !== 'chromium', 'Chromium only');
  test.setTimeout(240_000);
  const host = await (await browser.newContext()).newPage();
  await signIn(host, 'host');
  const code = await hostMatch(host, {
    title: 'Season icons',
    gameType: 'royale',
    drawMode: 'host',
    missed: 'autoMarkAfter',
    maxPlayers: 11,
  });
  try {
    expect((await post(host, `/api/v1/matches/${code}/join`, {})).status()).toBe(204);
    await fillAndStart(host, 11);
    for (let i = 0; i < 3; i += 1) await drawNext(host);
    const player = await (await browser.newContext()).newPage();
    await signIn(player, 'host');
    await player.goto(`/#/match/${code}`);
    await expect(player.locator('.own-cards .live-card').first()).toBeVisible({ timeout: 20_000 });
    await checkCards(player, '.own-cards .live-card', 'own card', true);
    const watcher = await (await browser.newContext()).newPage();
    await signIn(watcher, 'player-1');
    await watcher.goto(`/#/match/${code}`);
    await expect(watcher.getByTestId('watch-cards')).toBeVisible({ timeout: 20_000 });
    await checkCards(watcher, '[data-testid^="watch-card-"]', 'watched cards', false);
  } finally {
    await stopMatch(host, code);
  }
});
