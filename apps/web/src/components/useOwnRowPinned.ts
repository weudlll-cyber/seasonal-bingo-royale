/**
 * @file   apps/web/src/components/useOwnRowPinned.ts
 * @module web
 * @brief  Whether the viewer's own standings row is out of sight, so a copy stands under the list.
 *
 * Responsibility: one rule on the list's geometry, asked after every render, after a scroll and
 *                 when the list's size changes: would the own row show whole if there were no
 *                 strip? The list is measured without the strip and without the kit's whole-rows
 *                 cut, so the answer is the same with the strip and without it, and the strip never
 *                 stands under a list that shows the row. The kit's cut then decides what shows, so
 *                 this rule measures as the kit does (exact pixels) and allows what it allows.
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
  // What the list shows without the strip and the cut, and its outer height then.
  readonly view: number;
  readonly box: number;
}

// The kit's own rounding (its whole-rows plan): a row further past the foot than this is cut. A
// wider allowance here left the row in neither the list nor the strip.
const SLACK = 0.75;

export function ownRowInSight(list: ListGeometry): boolean {
  if (list.contentHeight <= list.box + SLACK) return true;
  const scrolled = Math.min(list.scrollTop, Math.max(0, list.contentHeight - list.view));
  const top = list.rowTop - scrolled;
  return top >= -SLACK && top + list.rowHeight <= list.view + SLACK;
}

// How far a transform holds the row from where it will rest (a row gliding to its new place):
// `matrix(a, b, c, d, x, y)` or `matrix3d(…)` with y 14th, and `translate` as "x y".
function glide(row: HTMLElement): number {
  const { transform, translate } = getComputedStyle(row);
  const [, threeD, values] = /^matrix(3d)?\((.+)\)$/.exec(transform) ?? [];
  const moved = Number(values?.split(',')[threeD === undefined ? 5 : 13] ?? 0);
  return moved + (Number.parseFloat((translate || '').split(' ')[1] ?? '') || 0);
}

// The list and the row in the list's own exact px, a scaled (fitted) screen included: `offsetTop`
// and `clientHeight` are whole numbers, and their rounding alone passes the kit's allowance.
function measure(list: HTMLElement, row: HTMLElement): ListGeometry {
  const outer = list.getBoundingClientRect();
  const whole = list.offsetHeight;
  const scaled = whole > 0 && outer.height > 0 && Math.abs(outer.height - whole) > 1;
  const scale = scaled ? outer.height / whole : 1;
  const style = getComputedStyle(list);
  const top = Number.parseFloat(style.borderTopWidth) || 0;
  const bottom = Number.parseFloat(style.borderBottomWidth) || 0;
  const at = row.getBoundingClientRect();
  return {
    rowTop: (at.top - outer.top) / scale - top - glide(row) + list.scrollTop,
    rowHeight: at.height / scale,
    scrollTop: list.scrollTop,
    contentHeight: list.scrollHeight,
    view: outer.height / scale - top - bottom,
    box: outer.height / scale - top,
  };
}

// Measured, not worked out: the strip hidden and the kit's cut lifted (its `max-height`) for this
// one reading. Adding the strip's room back counted it twice where the cut list had given it none,
// and the strip was pinned and unpinned without end (2026-12-16).
export function geometryOf(list: HTMLElement, row: HTMLElement): ListGeometry {
  const strip = list.parentElement?.querySelector<HTMLElement>(':scope > .rank-pinned');
  const cap = list.style.maxHeight;
  list.style.maxHeight = '';
  if (strip != null) strip.style.display = 'none';
  const measured = measure(list, row);
  list.style.maxHeight = cap;
  if (strip != null) strip.style.display = '';
  return measured;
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
      setPinned(!ownRowInSight(geometryOf(root, row)));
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
