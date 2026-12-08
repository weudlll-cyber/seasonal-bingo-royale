// @vitest-environment jsdom
/**
 * @file   apps/web/src/components/rankRowFit.test.tsx
 * @module web
 * @brief  A ranked row stays one line: the name's type gives way, never the points.
 *
 * Responsibility: with the row's, its parts' and the name text's widths given (jsdom lays
 *                 nothing out), on a desktop width a row whose name lacks 10 px sets the name
 *                 smaller by that much and stays one line; a row that would need the name below
 *                 the 14 px floor keeps the floor and may wrap (`is-wrapping`); a row that fits,
 *                 and any row on a phone, keep the stylesheet's size (picture review of
 *                 2026-12-08: the own row with "▲" at 1280x720). An out row drops its season
 *                 marks (`is-terse`) before its name goes below the floor. A second pass over
 *                 unchanged sizes writes nothing new.
 * Depends on:     @testing-library/react, ./RankRow
 * Spec:           docs/spec/01-game-design.md §13
 */
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { RankRow } from './RankRow.js';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  Reflect.deleteProperty(Range.prototype, 'getBoundingClientRect');
});

const ROW = 320;
const NAME_AT_16 = 115;
const MARKS = 30;

// Lays the row out: `rest` px of rank, figure, marks and points beside the name, in 320 px,
// the name's text 115 px at 16 px and proportional to its type size.
function layOut(rest: number, desktop = true): void {
  vi.stubGlobal('matchMedia', () => ({ matches: desktop }));
  const fontOf = (el: Element | null) =>
    parseFloat((el as HTMLElement | null)?.style.fontSize || '16');
  // jsdom's Range has no boxes: this one measures the name's text (removed after each test).
  Object.defineProperty(Range.prototype, 'getBoundingClientRect', {
    configurable: true,
    value: function (this: Range) {
      const name = this.startContainer.parentElement?.closest('.rank-name') ?? null;
      return DOMRect.fromRect({ width: (NAME_AT_16 * fontOf(name)) / 16, height: 20 });
    },
  });
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
    this: HTMLElement,
  ) {
    if (this.classList.contains('rank-seasons')) return DOMRect.fromRect({ width: MARKS });
    return DOMRect.fromRect({ width: this.classList.contains('rank-num') ? rest : 0 });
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
        fontSize: `${String(fontOf(el.classList.contains('rank-name') ? el : null))}px`,
      }) as CSSStyleDeclaration,
  );
}

function renderOwnRow(out = false) {
  const view = (
    <ul>
      <RankRow
        rank={2}
        name="Preview_Tester"
        note="35 pts"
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

  it('drops the season marks of an out row before its name goes below the floor', () => {
    // 20 px short with the marks (13.2 px, below the floor), 10 px to spare without them.
    layOut(ROW - NAME_AT_16 - 10);
    const { row } = renderOwnRow(true);
    expect([sizeOf(row), row.classList.contains('is-terse')]).toEqual(['', true]);
    expect(row.classList.contains('is-wrapping')).toBe(false);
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
