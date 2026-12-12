/**
 * @file   apps/web/src/components/useWholeRows.ts
 * @module web/components
 * @brief  A scrolling ranked list whose visible part ends at a whole row (owner decision of 2026-12-10).
 *
 * Responsibility: the room a list is given (its flex share) is rarely a whole number of rows, and then
 *                 the kit's "More below" fade lay over half a row or a group heading. This hook cuts
 *                 the list's height back to the last row that fits whole, plus the fade's own height
 *                 below it, so the sign stands under the last whole row and covers nothing; the
 *                 band left over is less than one row. A group heading is never the last thing
 *                 shown. A list that fits whole is left alone (no sign, no cut). It measures
 *                 again when the list's parent, the list or its rows change size or number; the
 *                 height it set never feeds back, because only the unset height is measured.
 * Depends on:     react
 * Used by:        ./Standings, ./FinalPlacement, ./MatchLogLink, ./PlayerPills, ../game/LobbyScroll
 * Spec:           docs/concepts/arena-look.md "The scroll rule of 2026-12-10"
 */
import { useLayoutEffect, type RefObject } from 'react';

// The kit's fade height (`--sk-scroll-fade-height`, set on a scroll box) in px.
function fadeHeight(list: HTMLElement): number {
  const probe = document.createElement('div');
  probe.style.cssText =
    'position:absolute;visibility:hidden;height:var(--sk-scroll-fade-height,0px)';
  list.appendChild(probe);
  const px = probe.offsetHeight;
  probe.remove();
  return px;
}

const ROWS = '.rank-row, .rank-group, .rank-divider, h3, .lobby-item, .lobby-done-head, .own-match';

const isHeading = (row: Element): boolean =>
  /group|divider/.test(row.className) || /^H\d$/.test(row.tagName);

// Sets the list's max-height so that its visible part ends at a whole row, with the fade under it.
function cutToWholeRows(list: HTMLElement): void {
  list.style.maxHeight = '';
  // Since kit v0.60.4 the sign's strip is the box's own bottom border (border-box): the room is
  // the box's whole height, of which the strip takes the fade's height while the list scrolls.
  const room = list.offsetHeight;
  if (list.scrollHeight <= room + 1) return;
  const fade = fadeHeight(list);
  const origin = list.getBoundingClientRect().top + list.clientTop - list.scrollTop;
  let whole = 0;
  // The placement's rows lie deeper than the list's children; a log's lines are its children.
  const found = list.querySelectorAll(ROWS);
  const items = [...(found.length > 0 ? found : list.children)];
  for (const row of items) {
    const bottom = row.getBoundingClientRect().bottom - origin;
    if (bottom + fade > room) break;
    if (!isHeading(row)) whole = bottom;
  }
  if (whole > 0) list.style.maxHeight = `${String(Math.ceil(whole + fade))}px`;
}

export function useWholeRows(list: RefObject<HTMLElement | null>): void {
  useLayoutEffect(() => {
    const box = list.current;
    if (box === null || typeof ResizeObserver === 'undefined') return undefined;
    // Rows come and go (a standing out, a log line): the cut is made again.
    const rows = new MutationObserver(() => {
      run();
    });
    const run = () => {
      cutToWholeRows(box);
      // The measuring probe came and went in the list: that is no change of the rows.
      rows.takeRecords();
    };
    // The list's own size is observed and the cut changes that size: the cut is written in the
    // next frame, outside the observer's delivery (no "ResizeObserver loop" notice).
    let frame = 0;
    const resize = new ResizeObserver(() => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(run);
    });
    if (box.parentElement !== null) resize.observe(box.parentElement);
    resize.observe(box);
    rows.observe(box, { childList: true });
    run();
    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
      rows.disconnect();
      box.style.maxHeight = '';
    };
  }, [list]);
}
