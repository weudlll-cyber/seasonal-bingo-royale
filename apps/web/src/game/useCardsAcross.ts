/**
 * @file   apps/web/src/game/useCardsAcross.ts
 * @module web/game
 * @brief  How many watched cards stand in a row: all four where the column holds them, else two by two.
 *
 * Responsibility: the four watched cards stand side by side when their column is as wide as four
 *                 cards and their gaps (`--watch-card-w` and `--w-gap` of ./wideColumns.css, so the
 *                 cards' own least width, not a window's), otherwise two by two. Four in a row are
 *                 half as high, which is what a low window needs (owner decision of 2026-12-10:
 *                 the cards stay in sight and never scroll). The answer is the grid's
 *                 `data-across` ("4" or "2"); ./wideCards.css sets the columns from it. Never three
 *                 and one: that is why it is a count, not an auto-fit. Measured again whenever the
 *                 column's width changes; the column's own width does not depend on the answer
 *                 (./wideColumns.css), so it cannot swing back and forth.
 * Depends on:     react
 * Used by:        ./WatchCards
 * Spec:           docs/concepts/arena-look.md "The scroll rule of 2026-12-10"
 */
import { useLayoutEffect, type RefObject } from 'react';

// A length of the screen's tokens in px: a probe as wide as `value`, read and removed.
function pxOf(host: HTMLElement, value: string): number {
  const probe = document.createElement('div');
  probe.style.cssText = `position:absolute;visibility:hidden;width:${value}`;
  host.appendChild(probe);
  const px = probe.offsetWidth;
  probe.remove();
  return px;
}

export function useCardsAcross(grid: RefObject<HTMLElement | null>): void {
  useLayoutEffect(() => {
    const box = grid.current;
    if (box === null || typeof ResizeObserver === 'undefined') return undefined;
    // The column the cards stand in (the grid itself is as wide as it is told).
    const column = box.parentElement ?? box;
    const run = () => {
      const card = pxOf(column, 'var(--watch-card-w, 0px)');
      const gap = pxOf(column, 'var(--w-gap, 0px)');
      const four = card > 0 && column.clientWidth + 1 >= 4 * card + 3 * gap;
      box.dataset['across'] = four ? '4' : '2';
    };
    const resize = new ResizeObserver(run);
    resize.observe(column);
    run();
    return () => {
      resize.disconnect();
    };
  }, [grid]);
}
