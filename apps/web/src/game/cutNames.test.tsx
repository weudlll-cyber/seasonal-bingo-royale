// @vitest-environment jsdom
/**
 * @file   apps/web/src/game/cutNames.test.tsx
 * @module web/game
 * @brief  The cut's names stand in two lines, then "and N more" (the kit's useWholeItems).
 *
 * Responsibility: as many names as two lines hold, the viewer's own among them; the players the
 *                 server does not name count into "and N more" (data-sk-more-rest).
 * Depends on:     @testing-library/react, ./InterludeCards
 * Spec:           docs/spec/01-game-design.md §7 (D20)
 */
import type { RoundRecap } from '@sbr/contracts';
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { RecapCardBody } from './InterludeCards.js';

const NAMES = ['Ada', 'Bo', 'Cy', 'Dee', 'Eve', 'Fin', 'Gus', 'Hal'];
const recap = { cut: { outCount: 12, out: NAMES, saved: [] } } as unknown as RoundRecap;

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const items = (): string[] =>
  [...document.querySelectorAll<HTMLElement>('.interlude-names li')]
    .filter((li) => li.style.display !== 'none')
    .map((li) => li.textContent);

// Three entries to a line of 22 px, counted over the shown ones.
function measuredLines(): void {
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    const shown = [...(this.parentElement?.children ?? [])].filter(
      (c) => (c as HTMLElement).style.display !== 'none',
    );
    return new DOMRect(0, Math.floor(shown.indexOf(this) / 3) * 22, 40, 20);
  });
}

describe("the cut's names", () => {
  it('stand in two lines, the unnamed players counted in', () => {
    measuredLines();
    render(<RecapCardBody card="cut" recap={recap} me={null} compact />);
    expect(items()).toEqual(['Ada', 'Bo', 'Cy', 'Dee', 'Eve', 'and 7 more']);
  });

  it("keep the viewer's own name among those shown", () => {
    measuredLines();
    render(<RecapCardBody card="cut" recap={recap} me="Hal" compact />);
    expect(items()).toEqual(['Ada', 'Bo', 'Cy', 'Dee', 'Hal', 'and 7 more']);
  });

  it('all show where nothing can be measured', () => {
    render(<RecapCardBody card="cut" recap={recap} me={null} compact />);
    expect(items()).toEqual([...NAMES, 'and 4 more']);
  });
});
