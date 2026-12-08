// @vitest-environment jsdom
/**
 * @file   apps/web/src/components/rankRowFit.test.tsx
 * @module web
 * @brief  A ranked row stays one line: the name's type gives way, never the points.
 *
 * Responsibility: with the row's, its parts' and the name text's widths given (jsdom lays
 *                 nothing out), on a desktop width a row whose name lacks 10 px sets the name
 *                 smaller by that much and stays one line; a row that would need the name below
 *                 the floor (14 px at a 16 px root, 0.875 rem) keeps the floor and may wrap
 *                 (`is-wrapping`); a row that fits,
 *                 and any row on a phone, keep the stylesheet's size (picture review of
 *                 2026-12-08: the own row with "▲" at 1280x720). An out row leaves out its season
 *                 marks and "out in cut K · " (`is-terse`, the lead kept for screen readers)
 *                 before its name goes below the floor. A second pass over unchanged sizes writes
 *                 nothing new.
 * Depends on:     @testing-library/react, ./RankRow
 * Spec:           docs/spec/01-game-design.md §13
 */
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { OutNote, RankRow } from './RankRow.js';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  Reflect.deleteProperty(Range.prototype, 'getBoundingClientRect');
});

const ROW = 320;
const NAME_AT_16 = 115;
const MARKS = 30;
const LEAD = 60;

// Lays the row out: `rest` px of rank, figure and points beside the name, in 320 px, the name's
// text 115 px at 16 px and proportional to its type size; an out row's marks 30 px and its
// "out in cut K · " 60 px (in the note's width while it shows). `root`: the page's font size.
// Returns a setter for `rest`: the type scaled while the row keeps its width.
function layOut(rest: number, desktop = true, root = 16): (next: number) => void {
  let beside = rest;
  vi.stubGlobal('matchMedia', () => ({ matches: desktop }));
  const fontOf = (el: Element | null) =>
    parseFloat((el as HTMLElement | null)?.style.fontSize || '16');
  // jsdom's Range has no boxes: this one measures the name's text (removed after each test).
  Object.defineProperty(Range.prototype, 'getBoundingClientRect', {
    configurable: true,
    value: function (this: Range) {
      const from = this.startContainer.parentElement;
      if (from?.closest('.rank-note-cut') != null) return DOMRect.fromRect({ width: LEAD });
      const name = from?.closest('.rank-name') ?? null;
      return DOMRect.fromRect({ width: (NAME_AT_16 * fontOf(name)) / 16, height: 20 });
    },
  });
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
    this: HTMLElement,
  ) {
    if (this.classList.contains('rank-seasons')) return DOMRect.fromRect({ width: MARKS });
    if (this.classList.contains('rank-note')) {
      const shown = this.querySelector('.rank-note-cut') !== null;
      const terse = this.closest('.is-terse') !== null;
      return DOMRect.fromRect({ width: shown && !terse ? LEAD : 0 });
    }
    return DOMRect.fromRect({ width: this.classList.contains('rank-num') ? beside : 0 });
  });
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(function (
    this: HTMLElement,
  ) {
    return this.tagName === 'LI' ? ROW : 0;
  });
  vi.spyOn(window, 'getComputedStyle').mockImplementation(
    (el: Element) =>
      ({
        display: 'inline',
        position: 'static',
        columnGap: '0px',
        paddingLeft: '0px',
        paddingRight: '0px',
        fontSize:
          el === document.documentElement
            ? `${String(root)}px`
            : `${String(fontOf(el.classList.contains('rank-name') ? el : null))}px`,
      }) as CSSStyleDeclaration,
  );
  return (next) => {
    beside = next;
  };
}

function renderOwnRow(out = false) {
  const view = (
    <ul>
      <RankRow
        rank={2}
        name="Preview_Tester"
        note={out ? <OutNote cut={1} points={35} /> : '35 pts'}
        seasons={out ? ['winter'] : null}
        own
        out={out}
        moved
        attrs={{ 'data-testid': 'row' }}
      />
    </ul>
  );
  const { rerender } = render(view);
  return {
    row: screen.getByTestId('row'),
    again: () => {
      rerender(view);
    },
  };
}

const sizeOf = (row: HTMLElement) =>
  row.querySelector<HTMLElement>('.rank-name')?.style.fontSize ?? '';

describe('a ranked row', () => {
  it('sets the name smaller by what the row lacks and stays one line, also when measured again', () => {
    layOut(ROW - NAME_AT_16 + 10);
    const { row, again } = renderOwnRow();
    // 105 of the name's 115 px at 16 px: 14.6 px.
    expect(sizeOf(row)).toBe('14.6px');
    expect(row.classList.contains('is-wrapping')).toBe(false);
    expect(row.textContent).toContain('35 pts');
    again();
    expect(sizeOf(row)).toBe('14.6px');
  });

  it('keeps the 14 px floor and only then lets the row wrap', () => {
    layOut(ROW - NAME_AT_16 + 40);
    const { row } = renderOwnRow();
    expect(sizeOf(row)).toBe('14px');
    expect(row.classList.contains('is-wrapping')).toBe(true);
  });

  it('grows the floor with the page font: 17.5 px at a 20 px root', () => {
    layOut(ROW - NAME_AT_16 + 10, true, 20);
    const { row } = renderOwnRow();
    expect([sizeOf(row), row.classList.contains('is-wrapping')]).toEqual(['17.5px', true]);
  });

  it('leaves out the marks and "out in cut K · " of an out row before its name goes below the floor, never the points', () => {
    // 80 px short in full (4.9 px, below the floor), 10 px to spare without marks and lead.
    layOut(ROW - NAME_AT_16 - 10);
    const { row, again } = renderOwnRow(true);
    expect([sizeOf(row), row.classList.contains('is-terse')]).toEqual(['', true]);
    expect(row.classList.contains('is-wrapping')).toBe(false);
    // The lead stays in the row for screen readers; the stylesheet only puts it out of sight.
    expect(row.querySelector('.rank-note')?.textContent).toBe('out in cut 1 · 35 pts');
    again();
    expect([sizeOf(row), row.classList.contains('is-terse')]).toEqual(['', true]);
  });

  it("keeps the stylesheet's size where the row fits, and on a phone", () => {
    layOut(ROW - NAME_AT_16 - 20);
    expect(sizeOf(renderOwnRow().row)).toBe('');
    cleanup();
    layOut(ROW - NAME_AT_16 + 40, false);
    const { row } = renderOwnRow();
    expect([sizeOf(row), row.classList.contains('is-wrapping')]).toEqual(['', false]);
  });
});

describe('a ranked row after a resize', () => {
  it('measures again when the parts change size and the row keeps its width', () => {
    let resized = (): void => undefined;
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(cb: () => void) {
          resized = cb;
        }
        observe(): void {}
        disconnect(): void {}
      },
    );
    const scale = layOut(ROW - NAME_AT_16 + 40);
    const { row } = renderOwnRow();
    expect([sizeOf(row), row.classList.contains('is-wrapping')]).toEqual(['14px', true]);
    // The kit's fit sets the type smaller for a new window height: the parts beside the name
    // take 30 px less, the row keeps its width (no new row width to observe).
    scale(ROW - NAME_AT_16 + 10);
    resized();
    expect([sizeOf(row), row.classList.contains('is-wrapping')]).toEqual(['14.6px', false]);
  });

  it('measures again on the next frame after the theme of the page changes', async () => {
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
      cb(0);
      return 1;
    });
    const scale = layOut(ROW - NAME_AT_16 + 40);
    const { row } = renderOwnRow();
    expect(row.classList.contains('is-wrapping')).toBe(true);
    // The theme's type takes 30 px less beside the name; no box the observer sees changes.
    scale(ROW - NAME_AT_16 + 10);
    document.documentElement.setAttribute('data-theme', 'dark');
    await new Promise((done) => setTimeout(done, 0));
    document.documentElement.removeAttribute('data-theme');
    expect([sizeOf(row), row.classList.contains('is-wrapping')]).toEqual(['14.6px', false]);
  });
});
