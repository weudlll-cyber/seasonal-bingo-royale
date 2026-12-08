/**
 * @file   apps/web/src/components/useRowFit.ts
 * @module web
 * @brief  Keeps a ranked row on one line by setting its name in smaller type.
 *
 * Responsibility: on desktop widths (where ./results.css keeps the row on one line) measure the
 *                 room the row leaves its name (its width less the rank, figure, marks, points
 *                 and gaps, each at its own width) and the name's text (a Range, so neither its
 *                 grown box nor the row's current wrap changes the answer); set the name's type
 *                 smaller by what it lacks, never below the readable floor (14 px, decision of
 *                 2026-11-20); the rank, the marks and the points keep their size. Where the
 *                 floor is not enough, an out row first drops its season marks (`is-terse`: they
 *                 no longer count, as on a phone); only then may the row wrap (`is-wrapping`: the
 *                 marks and points move to a second line, fit audit F7). The marks are measured
 *                 apart, so whether they show does not change the answer. The answer depends on the sizes alone and is
 *                 written only when it changes, so a resize never sets off another. Measured
 *                 after each render, when the row's width changes and when the web fonts are in.
 *                 The picture review of 2026-12-08 found the own row's bold name pushing
 *                 "35 pts" to a second line at 1280x720. Display only.
 * Depends on:     react
 * Used by:        ./RankRow
 * Spec:           docs/spec/01-game-design.md §13; docs/concepts/fit-audit.md (F7)
 */
import { useLayoutEffect, type RefObject } from 'react';

// The readable floor of a name in a ranked row, in px (owner decision of 2026-11-20).
const FLOOR_PX = 14;
// Desktop widths, as ./results.css draws the one-line row (its @media (min-width: 481px)).
const DESKTOP = '(min-width: 481px)';

// The width of the name's own text (a profile link, a button's or the plain name), without the
// hidden "(you)" or "show this card".
function textWidth(name: HTMLElement): number {
  const walk = document.createTreeWalker(name, NodeFilter.SHOW_TEXT);
  let width = 0;
  for (let n = walk.nextNode(); n !== null; n = walk.nextNode()) {
    if (n.parentElement?.closest('.sbr-visually-hidden') != null) continue;
    const range = document.createRange();
    range.selectNodeContents(n);
    width += range.getBoundingClientRect().width;
  }
  return width;
}

interface Room {
  // The name's room with the season marks shown, and without them (an out row may drop them).
  readonly withMarks: number;
  readonly withoutMarks: number;
}

// The room the row leaves its name: its inner width less every other part in the flow and the
// gaps between all of them, with and without the season marks. The marks are measured apart,
// so the answer is the same whether they show or not.
function roomFor(row: HTMLElement, name: HTMLElement): Room {
  const style = getComputedStyle(row);
  const marks = row.querySelector<HTMLElement>(':scope > .rank-seasons');
  const parts = [...row.children].filter((c) => {
    const s = getComputedStyle(c);
    return c !== marks && s.display !== 'none' && s.position !== 'absolute';
  });
  const others = parts
    .filter((c) => c !== name)
    .reduce((sum, c) => sum + c.getBoundingClientRect().width, 0);
  const gap = parseFloat(style.columnGap) || 0;
  const padding = parseFloat(style.paddingLeft) + parseFloat(style.paddingRight);
  const withoutMarks = row.clientWidth - padding - others - gap * Math.max(parts.length - 1, 0);
  const marksWidth = marks === null ? 0 : marks.getBoundingClientRect().width + gap;
  return { withMarks: withoutMarks - marksWidth, withoutMarks };
}

interface Fit {
  readonly size: string;
  readonly terse: boolean;
  readonly wrap: boolean;
}

const sizeOf = (px: number): string => `${String(Math.round(px * 10) / 10)}px`;

// The name first gives way down to its floor; then an out row drops its marks (they no longer
// count, as on a phone); only then does the row wrap.
function choose(base: number, wanted: number, room: Room, out: boolean): Fit {
  if (wanted <= room.withMarks + 0.5) return { size: '', terse: false, wrap: false };
  const scaled = (base * room.withMarks) / wanted;
  if (scaled >= FLOOR_PX || !out || room.withoutMarks === room.withMarks)
    return { size: sizeOf(Math.max(FLOOR_PX, scaled)), terse: false, wrap: scaled < FLOOR_PX };
  const terse = (base * room.withoutMarks) / wanted;
  if (terse >= base) return { size: '', terse: true, wrap: false };
  return { size: sizeOf(Math.max(FLOOR_PX, terse)), terse: true, wrap: terse < FLOOR_PX };
}

// Applies the choice; written only where it changed.
function fit(row: HTMLElement, name: HTMLElement): void {
  let chosen: Fit = { size: '', terse: false, wrap: false };
  // A row not laid out (no width: a test's DOM, a hidden list) keeps the stylesheet's way.
  const laidOut = row.clientWidth > 0 && typeof window.matchMedia === 'function';
  if (laidOut && window.matchMedia(DESKTOP).matches) {
    const base = parseFloat(getComputedStyle(row).fontSize);
    const current = parseFloat(getComputedStyle(name).fontSize);
    // The text's width at the stylesheet's size.
    const wanted = (textWidth(name) * base) / current;
    if (base > 0 && current > 0)
      chosen = choose(base, wanted, roomFor(row, name), row.classList.contains('is-out'));
  }
  if (name.style.fontSize !== chosen.size) name.style.fontSize = chosen.size;
  for (const [flag, on] of [
    ['is-terse', chosen.terse],
    ['is-wrapping', chosen.wrap],
  ] as const) {
    if (row.classList.contains(flag) !== on) row.classList.toggle(flag, on);
  }
}

export function useRowFit(
  rowRef: RefObject<HTMLElement | null>,
  nameRef: RefObject<HTMLElement | null>,
): void {
  // Every render: the name, the marks or the points may have changed.
  useLayoutEffect(() => {
    const row = rowRef.current;
    const name = nameRef.current;
    if (row === null || name === null) return undefined;
    const again = (): void => {
      fit(row, name);
    };
    again();
    let live = true;
    // A web font that arrives late changes the text's width, not the row's (a test's DOM has
    // no font set).
    if ('fonts' in document)
      void document.fonts.ready.then(() => {
        if (live) again();
      });
    if (typeof ResizeObserver !== 'function')
      return () => {
        live = false;
      };
    let width = row.clientWidth;
    // Only a new width can change the answer (a height change is this fit's own wrap).
    const seen = new ResizeObserver(() => {
      if (row.clientWidth === width) return;
      width = row.clientWidth;
      again();
    });
    seen.observe(row);
    return () => {
      live = false;
      seen.disconnect();
    };
  });
}
