/**
 * @file   apps/web/src/game/useSpaceScale.ts
 * @module web/game
 * @brief  React hook: the wide match screens' one scale, from the space the game area has.
 *
 * Responsibility: the owner's rule of 2026-12-08 (evening): no rules for particular window or font
 *                 sizes on a desktop; one style that scales with the space. The space is the
 *                 screen's own box (the game area, under the chat strip or the whole window
 *                 below the top bar); `--space` is how many times the reference area fits it, the
 *                 smaller of its width and height (1 at 1280x720 under the website's chat strip,
 *                 in root-font steps, so a larger font scales the same way). Every size of the
 *                 wide screens is `--space` times a fixed proportion (`--u`, ./wideBase.css).
 *                 `--fit` is the same scale held between the kit's floor (0.6) and full size (1):
 *                 the kit's text tokens follow it, never above their size or below their floors,
 *                 and `data-sk-fit-scale` names it for the kit's checks. Measured before the
 *                 first paint and again when the box or the root font changes, in the next frame
 *                 (never inside the observer's own delivery).
 * Depends on:     react
 * Used by:        ./WideArena, ../host/WideConsole
 * Spec:           docs/concepts/arena-look.md "Scaling rules"; docs/spec/01-game-design.md §13
 */
import { useLayoutEffect, useRef, type RefObject } from 'react';

// The reference game area in root-font steps: 1200 x 464 px at 16 px, what 1280x720 leaves
// under the website's chat strip.
const WIDTH_STEPS = 75;
const HEIGHT_STEPS = 29;
// The kit's scale floor (kit src/fit.ts FIT_FLOORS, not exported) and its full size.
const FIT_FLOOR = 0.6;
const FULL = 1;

const rounded = (n: number): number => Math.round(n * 1000) / 1000;

// How many times the reference area fits a box of `width` x `height` px at a root font of
// `rootPx`: the smaller of the two, so the screen fits both ways.
export function spaceOf(width: number, height: number, rootPx: number): number {
  return rounded(Math.min(width / (WIDTH_STEPS * rootPx), height / (HEIGHT_STEPS * rootPx)));
}

// The kit's scale for that space: never below its floor, never above full size.
export const fitOf = (space: number): number => Math.min(FULL, Math.max(FIT_FLOOR, space));

// Sets the scale on the screen's root; a box not laid out (a test's DOM) keeps the stylesheet's.
function apply(root: HTMLElement): void {
  const rootPx = Number.parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
  const space = spaceOf(root.clientWidth, root.clientHeight, rootPx);
  if (!(space > 0)) return;
  const fit = String(fitOf(space));
  if (root.style.getPropertyValue('--space') !== String(space))
    root.style.setProperty('--space', String(space));
  if (root.style.getPropertyValue('--fit') !== fit) root.style.setProperty('--fit', fit);
  if (root.dataset['skFitScale'] !== fit) root.dataset['skFitScale'] = fit;
}

// Measures now and in the next frame after the box or the root font changes; returns the stop.
function watch(root: HTMLElement): () => void {
  apply(root);
  let frame = 0;
  const later = (): void => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      apply(root);
    });
  };
  // Browsers only; a test's DOM may have no observers.
  const box = typeof ResizeObserver === 'function' ? new ResizeObserver(later) : null;
  box?.observe(root);
  // A new root font (the reader's setting, a test's) leaves the box as it is.
  const font = new MutationObserver(later);
  font.observe(document.documentElement, { attributes: true, attributeFilter: ['style'] });
  return () => {
    cancelAnimationFrame(frame);
    box?.disconnect();
    font.disconnect();
  };
}

export function useSpaceScale<T extends HTMLElement>(): RefObject<T | null> {
  const ref = useRef<T>(null);
  useLayoutEffect(() => {
    const root = ref.current;
    return root === null ? undefined : watch(root);
  }, []);
  return ref;
}
