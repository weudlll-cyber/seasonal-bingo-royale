/**
 * @file   apps/web/src/components/useOwnRowPinned.ts
 * @module web
 * @brief  Whether the viewer's own standings row is out of sight, so a copy stands under the list.
 *
 * Responsibility: one rule on the list's geometry, asked after every render, after a scroll and
 *                 when the list's size changes: would the own row show whole if there were no
 *                 strip? The strip's room is added back, so the answer is the same with the strip
 *                 and without it, and the strip never stands under a list that shows the row. The
 *                 room is counted with the kit's whole-rows cut added back (useWholeRows), whose
 *                 rounding leaves a whole row up to a pixel past the foot.
 * Depends on:     react
 * Used by:        ./Standings
 * Spec:           docs/spec/01-game-design.md §7.5, §13 (D23)
 */
import { useLayoutEffect, useRef, useState, type RefObject } from 'react';

export interface ListGeometry {
  // The own row, from the top of the list's content.
  readonly rowTop: number;
  readonly rowHeight: number;
  readonly scrollTop: number;
  readonly contentHeight: number;
  // What the list would show without the strip: with the "More below" sign, and without any.
  readonly view: number;
  readonly box: number;
}

// Whole numbers of a layout and the cut's rounding. A pinned row is asked one pixel more than an
// unpinned one, so a row on the edge cannot switch the strip on and off.
const SLACK = 2;
const SLACK_PINNED = 1;

export function ownRowInSight(list: ListGeometry, pinned: boolean): boolean {
  const slack = pinned ? SLACK_PINNED : SLACK;
  if (list.contentHeight <= list.box + slack) return true;
  const scrolled = Math.min(list.scrollTop, Math.max(0, list.contentHeight - list.view));
  const top = list.rowTop - scrolled;
  return top >= -slack && top + list.rowHeight <= list.view + slack;
}

function geometryOf(list: HTMLElement, row: HTMLElement): ListGeometry {
  const strip = list.parentElement?.querySelector<HTMLElement>(':scope > .rank-pinned');
  const stripRoom =
    strip == null ? 0 : strip.offsetTop + strip.offsetHeight - (list.offsetTop + list.offsetHeight);
  const cut = Number.parseFloat(list.style.getPropertyValue('--sk-scroll-cut')) || 0;
  return {
    rowTop:
      row.offsetParent === list ? row.offsetTop : row.offsetTop - list.offsetTop - list.clientTop,
    rowHeight: row.offsetHeight,
    scrollTop: list.scrollTop,
    contentHeight: list.scrollHeight,
    view: list.clientHeight + cut + stripRoom,
    box: list.offsetHeight - list.clientTop + stripRoom,
  };
}

export function useOwnRowPinned(): {
  readonly list: RefObject<HTMLOListElement | null>;
  readonly pinned: boolean;
} {
  const list = useRef<HTMLOListElement>(null);
  const [pinned, setPinned] = useState(false);
  // After every render: the rows may have changed places.
  useLayoutEffect(() => {
    const root = list.current;
    const row = root?.querySelector<HTMLElement>('.rank-row.is-own');
    if (root == null || row == null) {
      setPinned(false);
      return undefined;
    }
    const ask = (): void => {
      setPinned((was) => !ownRowInSight(geometryOf(root, row), was));
    };
    ask();
    root.addEventListener('scroll', ask, { passive: true });
    // A test's DOM has no ResizeObserver; every browser has. The answer is written in the next
    // frame, outside the observer's delivery.
    let frame = 0;
    const size =
      typeof ResizeObserver === 'undefined'
        ? null
        : new ResizeObserver(() => {
            cancelAnimationFrame(frame);
            frame = requestAnimationFrame(ask);
          });
    size?.observe(root);
    size?.observe(row);
    return () => {
      cancelAnimationFrame(frame);
      size?.disconnect();
      root.removeEventListener('scroll', ask);
    };
  });
  return { list, pinned };
}
