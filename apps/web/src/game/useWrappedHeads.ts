/**
 * @file   apps/web/src/game/useWrappedHeads.ts
 * @module web/game
 * @brief  Whether any head inside a box wrapped to a second line.
 *
 * Responsibility: after each render, and whenever a head changes its size, measure the
 *                 elements that match `selector` inside the box: true when one is taller than
 *                 one and a half of its own lines. The watched cards then keep room for a
 *                 second head line (./wideCards.css), so a name and its figures that wrap (fit
 *                 F7) never push two of the four cards out of sight (sweep of 2026-12-08).
 *                 Display only.
 * Depends on:     react
 * Used by:        ./WatchCards
 * Spec:           docs/spec/01-game-design.md §13 (D24); docs/concepts/fit-audit.md (F7)
 */
import { useLayoutEffect, useState, type RefObject } from 'react';

// One element is taller than one and a half of its lines (a line height in px; "normal" and
// the like are read as not wrapped).
function wrapped(el: HTMLElement): boolean {
  const line = Number.parseFloat(getComputedStyle(el).lineHeight);
  return Number.isFinite(line) && line > 0 && el.getBoundingClientRect().height > line * 1.5;
}

export function useWrappedHeads(box: RefObject<HTMLElement | null>, selector: string): boolean {
  const [any, setAny] = useState(false);
  // Every render: the heads may be new or hold new text. The same answer renders nothing more.
  useLayoutEffect(() => {
    const el = box.current;
    if (el === null) return undefined;
    const check = (): void => {
      setAny([...el.querySelectorAll<HTMLElement>(selector)].some(wrapped));
    };
    check();
    if (typeof ResizeObserver !== 'function') return undefined;
    const seen = new ResizeObserver(check);
    for (const head of el.querySelectorAll(selector)) seen.observe(head);
    return () => {
      seen.disconnect();
    };
  });
  return any;
}
