/**
 * @file   apps/web/src/game/useGlide.ts
 * @module web/game
 * @brief  Lets the marked elements of a box glide to their new places when their order changes.
 *
 * Responsibility: after a render with a new order (or a new size of the box), the elements inside
 *                 it that carry `data-glide` (a stable key) are measured inside the box; when the
 *                 order changed since they were measured before, a child whose place moved
 *                 starts where it was and glides to its new place in `ms` (a "first, last,
 *                 invert, play" move with the browser's own animation, transform only).
 *                 Nothing glides under reduced motion (`still`), at the first render, when the
 *                 box changed its size (a new layout is not a reorder; old places would start a
 *                 child outside its box, over its neighbours), or where
 *                 the browser has no Element.animate (tests). Display only: the order itself
 *                 comes from the caller.
 * Depends on:     react
 * Used by:        ./WatchCards
 * Spec:           docs/spec/01-game-design.md §13 (D24); docs/concepts/arena-look.md
 */
import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react';

// A child's place from its box's top left corner.
interface Place {
  readonly x: number;
  readonly y: number;
}

// The box's size and each marked element's place in it at one measure, by the child's key.
interface Places {
  readonly width: number;
  readonly height: number;
  readonly at: ReadonlyMap<string, Place>;
}

function placesOf(box: HTMLElement): Places {
  const frame = box.getBoundingClientRect();
  const at = new Map<string, Place>();
  for (const child of box.querySelectorAll<HTMLElement>('[data-glide]')) {
    const rect = child.getBoundingClientRect();
    at.set(child.dataset['glide'] ?? '', { x: rect.left - frame.left, y: rect.top - frame.top });
  }
  return { width: frame.width, height: frame.height, at };
}

// Under 1 px is the same size.
function sameSize(a: Places, b: Places): boolean {
  return Math.abs(a.width - b.width) < 1 && Math.abs(a.height - b.height) < 1;
}

export function useGlide<T extends HTMLElement>(
  order: string,
  ms: number,
  still: boolean,
): RefObject<T | null> {
  const box = useRef<T>(null);
  // The places and the order when last measured. A render with the same order and a box of the
  // same size measures nothing: every render measuring forced a layout in each update of the
  // match (2026-12-07); a new size of the box marks the places stale.
  const before = useRef<{ places: Places; order: string } | null>(null);
  const stale = useRef(true);
  useEffect(() => {
    const el = box.current;
    if (el === null || typeof ResizeObserver !== 'function') return undefined;
    const seen = new ResizeObserver(() => {
      stale.current = true;
    });
    seen.observe(el);
    return () => {
      seen.disconnect();
    };
  }, []);
  useLayoutEffect(() => {
    const el = box.current;
    const last = before.current;
    if (el === null || (last?.order === order && !stale.current)) return;
    const now = placesOf(el);
    stale.current = false;
    before.current = { places: now, order };
    if (last === null || last.order === order || still || !sameSize(last.places, now)) return;
    for (const child of el.querySelectorAll<HTMLElement>('[data-glide]')) {
      const key = child.dataset['glide'] ?? '';
      glide(child, last.places.at.get(key), now.at.get(key), ms);
    }
  });
  return box;
}

// One child from where it was to where it is now; nothing for a new child or a step under 1 px.
function glide(child: HTMLElement, from: Place | undefined, to: Place | undefined, ms: number) {
  if (from === undefined || to === undefined || typeof child.animate !== 'function') return;
  const dx = from.x - to.x;
  const dy = from.y - to.y;
  if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return;
  child.animate(
    [{ transform: `translate(${String(dx)}px, ${String(dy)}px)` }, { transform: 'none' }],
    { duration: ms, easing: 'ease-in-out' },
  );
  // Marked while it glides, for the played match's frame sequences (kit K171).
  child.setAttribute('data-sk-motion', '');
  window.setTimeout(() => {
    child.removeAttribute('data-sk-motion');
  }, ms);
}
