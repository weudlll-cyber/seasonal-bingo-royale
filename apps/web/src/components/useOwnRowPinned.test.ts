// @vitest-environment jsdom
/**
 * @file   apps/web/src/components/useOwnRowPinned.test.ts
 * @module web
 * @brief  When the viewer's own standings row is in sight, so no copy of it is pinned below.
 *
 * Responsibility: the rule on a list's geometry: whole rows and their sub-pixel rounding count as
 *                 in sight, a hidden or cut row does not, and the pin's own space changes nothing:
 *                 the list is measured without the strip and without the kit's cut.
 * Depends on:     vitest, ./useOwnRowPinned
 * Spec:           docs/spec/01-game-design.md §7.5, §13
 */
import { describe, expect, it } from 'vitest';

import { geometryOf, ownRowInSight, type ListGeometry } from './useOwnRowPinned.js';

// Twelve rows of 24 px in a list with room for eleven; the own row is the eleventh.
const LIST: ListGeometry = {
  rowTop: 240,
  rowHeight: 24,
  scrollTop: 0,
  contentHeight: 288,
  view: 264,
  box: 280,
};

describe("the viewer's own row in the standings", () => {
  it('is in sight as the last whole row, a rounding past the foot included', () => {
    expect(ownRowInSight(LIST, false)).toBe(true);
    expect(ownRowInSight({ ...LIST, view: 263 }, false)).toBe(true);
  });

  it('is not in sight below the foot, or cut by it', () => {
    expect(ownRowInSight({ ...LIST, rowTop: 264 }, false)).toBe(false);
    expect(ownRowInSight({ ...LIST, view: 250 }, false)).toBe(false);
  });

  it('is not in sight once the list has scrolled it out above', () => {
    expect(ownRowInSight({ ...LIST, rowTop: 0, scrollTop: 24 }, false)).toBe(false);
  });

  it('counts as in sight when every row fits without the strip', () => {
    // The list scrolls only because the strip took its room.
    expect(ownRowInSight({ ...LIST, rowTop: 264, view: 250, box: 290 }, true)).toBe(true);
  });

  it('asks a little more of a pinned row than of an unpinned one, so the answer stays', () => {
    const edge = { ...LIST, view: 262.5 };
    expect(ownRowInSight(edge, false)).toBe(true);
    expect(ownRowInSight(edge, true)).toBe(false);
  });
});

// A list in the kit's cut: capped at 200 px it gives the strip no room. Uncapped it is 250 px
// high without the strip and 224 px with it (jsdom lays nothing out, so the sizes are told).
function cappedList() {
  const panel = document.createElement('div');
  panel.innerHTML =
    '<ol class="rank-list"><li class="rank-row is-own"></li></ol><ol class="rank-list rank-pinned"></ol>';
  const [list, strip] = [...panel.children] as HTMLElement[];
  const row = list?.firstElementChild as HTMLElement;
  if (list === undefined || strip === undefined) throw new Error('no list');
  list.style.maxHeight = '200px';
  list.style.setProperty('--sk-scroll-cut', '50px');
  const height = (): number =>
    list.style.maxHeight !== '' ? 200 : strip.style.display === 'none' ? 250 : 224;
  Object.defineProperty(list, 'clientHeight', { get: height });
  Object.defineProperty(list, 'offsetHeight', { get: height });
  return { list, strip, row };
}

describe('the list’s measure for the own row (2026-12-16)', () => {
  it('is the same with a strip the capped list gave no room to: no pin and unpin without end', () => {
    const { list, strip, row } = cappedList();
    expect(geometryOf(list, row)).toMatchObject({ view: 250, box: 250 });
    expect(list.style.maxHeight).toBe('200px');
    expect(strip.style.display).toBe('');
  });
});
