/**
 * @file   apps/web/src/components/useRowFit.ts
 * @module web
 * @brief  Keeps a ranked row on one line by setting its name in smaller type.
 *
 * Responsibility: on desktop widths (where ./results.css keeps the row on one line) measure the
 *                 room the row leaves its name (its width less the rank, figure, marks, points
 *                 and gaps, each at its own width) and the name's text (a Range, so neither its
 *                 grown box nor the row's current wrap changes the answer); set the name's type
 *                 smaller by what it lacks, never below the readable floor (0.875 rem: 14 px at
 *                 the default font, decision of 2026-11-20); the rank, the marks and the points
 *                 keep their size. Where the floor is not enough, an out row first leaves out its
 *                 season marks and its note's "out in cut K · " (`is-terse`: as on a phone and in
 *                 the pinned strip; the lead stays for screen readers, never the points); only
 *                 then may the row wrap (`is-wrapping`: the marks and points move to a second
 *                 line, fit audit F7). The marks and the lead are measured apart, so whether they
 *                 show does not change the answer. The answer depends on the sizes alone and is
 *                 written only when it changes, so a resize never sets off another. Measured
 *                 after each render, when the row or one of its parts changes size (the kit's fit
 *                 scales the type while the row keeps its width), on the next frame after each and
 *                 after a change of the page's theme, and when the web fonts are in.
 *                 The picture review of 2026-12-08 found the own row's bold name pushing
 *                 "35 pts" to a second line at 1280x720. Display only.
 * Depends on:     react
 * Used by:        ./RankRow
 * Spec:           docs/spec/01-game-design.md §13; docs/concepts/fit-audit.md (F7)
 */
import { useLayoutEffect, type RefObject } from 'react';

// The readable floor of a name in a ranked row: 14 px at the default 16 px root, so it grows with
// the reader's font size (owner decision of 2026-11-20; e2e/playerFit "14 px × the font scale").
const FLOOR_REM = 0.875;
// Desktop widths, as ./results.css draws the one-line row (its @media (min-width: 481px)).
const DESKTOP = '(min-width: 481px)';

// The width of an element's own text (a profile link, a button's or the plain name, an out
// row's "out in cut K · "), without the hidden "(you)" or "show this card".
function textWidth(el: HTMLElement): number {
  const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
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
  // The name's room with the whole row shown, and with an out row's season marks and "out in
  // cut K · " left out (`is-terse`).
  readonly full: number;
  readonly terse: number;
}

// The room the row leaves its name: its inner width less every other part in the flow and the
// gaps between all of them, in full and terse. The marks and the note's lead are measured apart,
// so the answer is the same whichever of the two ways the row shows now.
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
  const lead = row.querySelector<HTMLElement>('.rank-note-cut');
  const leadWidth = lead === null ? 0 : textWidth(lead);
  // The lead is in the note's width unless this fit has left it out.
  const leadShown = row.classList.contains('is-terse') ? 0 : leadWidth;
  const gap = parseFloat(style.columnGap) || 0;
  const padding = parseFloat(style.paddingLeft) + parseFloat(style.paddingRight);
  const terse =
    row.clientWidth - padding - (others - leadShown) - gap * Math.max(parts.length - 1, 0);
  const marksWidth = marks === null ? 0 : marks.getBoundingClientRect().width + gap;
  return { full: terse - leadWidth - marksWidth, terse };
}

interface Fit {
  readonly size: string;
  readonly terse: boolean;
  readonly wrap: boolean;
}

// The name's type: the stylesheet's size, its text's width at that size and the floor, in px.
interface Type {
  readonly base: number;
  readonly wanted: number;
  readonly floor: number;
}

const sizeOf = (px: number): string => `${String(Math.round(px * 10) / 10)}px`;

// The name first gives way down to its floor; then an out row leaves out its marks and "out in
// cut K · " (as on a phone and in the pinned strip: under "Out of the match" the points say
// enough, the whole note stays for screen readers); only then does the row wrap.
function choose({ base, wanted, floor }: Type, room: Room, out: boolean): Fit {
  if (wanted <= room.full + 0.5) return { size: '', terse: false, wrap: false };
  const scaled = (base * room.full) / wanted;
  if (scaled >= floor || !out || room.terse === room.full)
    return { size: sizeOf(Math.max(floor, scaled)), terse: false, wrap: scaled < floor };
  const terse = (base * room.terse) / wanted;
  if (terse >= base) return { size: '', terse: true, wrap: false };
  return { size: sizeOf(Math.max(floor, terse)), terse: true, wrap: terse < floor };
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
    const floor = FLOOR_REM * parseFloat(getComputedStyle(document.documentElement).fontSize);
    if (base > 0 && current > 0)
      chosen = choose(
        { base, wanted, floor },
        roomFor(row, name),
        row.classList.contains('is-out'),
      );
  }
  if (name.style.fontSize !== chosen.size) name.style.fontSize = chosen.size;
  for (const [flag, on] of [
    ['is-terse', chosen.terse],
    ['is-wrapping', chosen.wrap],
  ] as const) {
    if (row.classList.contains(flag) !== on) row.classList.toggle(flag, on);
  }
}

// Calls `again` now and once more on the next frame (the kit's fit measures its scale a frame
// later), when the web fonts are in, when the row or one of its parts changes size (the kit's
// fit scales the type while the row keeps its width) and on the next frame after the page's
// theme, class or style changes (text widths change, the name's growing box may not). The answer
// does not depend on what was written, so a call too many writes nothing. Returns the stop.
function watch(row: HTMLElement, again: () => void): () => void {
  let live = true;
  let frame = 0;
  const later = (): void => {
    if (typeof requestAnimationFrame !== 'function') return;
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      if (live) again();
    });
  };
  const both = (): void => {
    again();
    later();
  };
  both();
  // A test's DOM has no font set.
  if ('fonts' in document)
    void document.fonts.ready.then(() => {
      if (live) again();
    });
  const stops: (() => void)[] = [];
  if (typeof ResizeObserver === 'function') {
    const seen = new ResizeObserver(both);
    seen.observe(row);
    for (const part of row.children) seen.observe(part);
    stops.push(() => {
      seen.disconnect();
    });
  }
  const page = new MutationObserver(later);
  page.observe(document.documentElement, { attributes: true });
  page.observe(document.body, { attributes: true });
  return () => {
    live = false;
    if (typeof cancelAnimationFrame === 'function') cancelAnimationFrame(frame);
    page.disconnect();
    for (const stop of stops) stop();
  };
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
    return watch(row, () => {
      fit(row, name);
    });
  });
}
