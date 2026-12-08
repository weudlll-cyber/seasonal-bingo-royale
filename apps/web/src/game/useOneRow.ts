/**
 * @file   apps/web/src/game/useOneRow.ts
 * @module web/game
 * @brief  Whether a box's children fit side by side in one row.
 *
 * Responsibility: after each render, and whenever the box or one of its children changes its
 *                 size, add up the children's widths and the gaps between them: true while that
 *                 sum fits the box's width. The buttons after a match (./EndActions) stand in one
 *                 row while it holds them all, else one under the other, so no button ever
 *                 stands alone on a second line (picture review of 2026-12-08). A child keeps its
 *                 own width in both layouts (../components/results.css), so the sum is the same
 *                 measure either way. Display only.
 * Depends on:     react
 * Used by:        ./EndActions
 * Spec:           docs/spec/01-game-design.md §13
 */
import { useLayoutEffect, useState, type RefObject } from 'react';

// The children's widths and the gaps between them fit the box (half a pixel of rounding).
function fits(box: HTMLElement): boolean {
  const children = [...box.children];
  const gap = Number.parseFloat(getComputedStyle(box).columnGap);
  const gaps = (Number.isFinite(gap) ? gap : 0) * Math.max(children.length - 1, 0);
  const sum = children.reduce((total, c) => total + c.getBoundingClientRect().width, gaps);
  return sum <= box.getBoundingClientRect().width + 0.5;
}

export function useOneRow(box: RefObject<HTMLElement | null>): boolean {
  const [one, setOne] = useState(true);
  // Every render: the children may have changed (a call starts or ends). The same answer
  // renders nothing more.
  useLayoutEffect(() => {
    const el = box.current;
    if (el === null) return undefined;
    const check = (): void => {
      setOne(fits(el));
    };
    check();
    if (typeof ResizeObserver !== 'function') return undefined;
    const seen = new ResizeObserver(check);
    for (const watched of [el, ...el.children]) seen.observe(watched);
    return () => {
      seen.disconnect();
    };
  });
  return one;
}
