/**
 * @file   e2e/roundCells.ts
 * @module e2e
 * @brief  The watched cards' cells are round and never smaller than their numbers.
 *
 * Responsibility: on the visible cards that match a selector, every read-only cell: its box (its
 *                 grey disc and, on a season cell, its season ring, the cell's own border) is
 *                 round, width to height 1:1 within 5 %; a marked cell's ball (its `::before`,
 *                 sized from its resolved style) is round the same way; and the ball, and a
 *                 season cell's ring inside its 2 px border, are at least as wide and as high as
 *                 the box of the cell's number text (a Range over its text node), half a pixel
 *                 of rounding allowed. On a centre one short of a pattern the white "1" disc
 *                 (.watch-togo) covers the ball and is what is measured. Picture review of
 *                 2026-12-08: flat ovals and balls smaller than their numbers on the spectator's
 *                 cards at 1278x629.
 * Depends on:     @playwright/test
 * Used by:        ./seasonIcons.spec, ./playColumns.spec
 * Spec:           docs/concepts/arena-look.md "The cell rule"; docs/spec/01-game-design.md §13
 */
import type { Page } from '@playwright/test';

export interface RoundCells {
  // Cells measured, and marked ones among them (each a ball).
  readonly cells: number;
  readonly balls: number;
  readonly faults: readonly string[];
}

export const roundCellFaults = (page: Page, cards: string): Promise<RoundCells> =>
  page.evaluate((selector) => {
    const faults: string[] = [];
    let cells = 0;
    let balls = 0;
    const textBox = (cell: Element) => {
      const walk = document.createTreeWalker(cell, NodeFilter.SHOW_TEXT);
      for (let n = walk.nextNode(); n !== null; n = walk.nextNode()) {
        const hidden = n.parentElement?.closest('.sbr-visually-hidden, .sk-season-icon');
        if ((n.textContent ?? '').trim() === '' || (hidden ?? null) !== null) continue;
        const range = document.createRange();
        range.selectNodeContents(n);
        return { box: range.getBoundingClientRect(), text: (n.textContent ?? '').trim() };
      }
      return null;
    };
    const round = (w: number, h: number) => w > 0 && h > 0 && Math.abs(w / h - 1) <= 0.05;
    const holds = (w: number, h: number, t: DOMRect) => w + 0.5 >= t.width && h + 0.5 >= t.height;
    const size = (w: number, h: number) => `${w.toFixed(1)}x${h.toFixed(1)}`;
    // The "1" disc covers the ball: what is seen is the disc.
    const ballOf = (cell: Element): readonly [number, number] => {
      const disc = cell.querySelector('.watch-togo')?.getBoundingClientRect();
      if (disc !== undefined) return [disc.width, disc.height];
      const s = getComputedStyle(cell, '::before');
      return [parseFloat(s.width), parseFloat(s.height)];
    };
    for (const card of document.querySelectorAll<HTMLElement>(selector)) {
      if (!card.checkVisibility()) continue;
      for (const cell of card.querySelectorAll<HTMLElement>('div[data-marked]')) {
        const number = textBox(cell);
        if (number === null) continue;
        cells += 1;
        const c = cell.getBoundingClientRect();
        const t = number.box;
        if (!round(c.width, c.height))
          faults.push(`${number.text}: cell ${size(c.width, c.height)} not round`);
        if (cell.dataset.season !== undefined && !holds(c.width - 4, c.height - 4, t))
          faults.push(`${number.text}: ring under its number ${size(t.width, t.height)}`);
        if (cell.dataset.marked !== 'true') continue;
        balls += 1;
        const [w, h] = ballOf(cell);
        if (!round(w, h)) faults.push(`${number.text}: ball ${size(w, h)} not round`);
        if (!holds(w, h, t))
          faults.push(`${number.text}: ball ${size(w, h)} under ${size(t.width, t.height)}`);
      }
    }
    return { cells, balls, faults };
  }, cards);
