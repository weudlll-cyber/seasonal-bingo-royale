// @vitest-environment jsdom
/**
 * @file   apps/web/src/game/fittedNames.test.tsx
 * @module web/game
 * @brief  The cut's names count up to two lines, so what stands first is never higher than that.
 *
 * Responsibility: the screen's fit measures a list as it first stands, and content that only shrinks
 *                 asks for no new fit: a list that started with every name left the pause at the
 *                 fit's floor, the card's head cut (docked at 1279x663, 2026-12-15).
 * Depends on:     react, @testing-library/react, ./FittedNames
 * Spec:           docs/spec/01-game-design.md §7 (D20)
 */
import { cleanup, render } from '@testing-library/react';
import { useLayoutEffect, type ReactElement } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { FittedNames } from './FittedNames.js';

const NAMES = ['Ada', 'Bo', 'Cy', 'Dee', 'Eve', 'Fin', 'Gus', 'Hal'];

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const items = (): string[] =>
  [...document.querySelectorAll('.interlude-names li')].map((li) => li.textContent);

// Lines of 20 px, three entries to a line.
function measuredLines(): void {
  vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(20);
  vi.spyOn(Element.prototype, 'scrollHeight', 'get').mockImplementation(function (this: Element) {
    return Math.ceil(this.children.length / 3) * 22;
  });
}

// What a fit around the list sees: its entries when the screen is first laid out.
function Watched({ seen }: { readonly seen: number[] }): ReactElement {
  useLayoutEffect(() => {
    seen.push(items().length);
  }, [seen]);
  return <FittedNames names={NAMES} total={12} me={null} />;
}

describe("the cut's names", () => {
  it('never stand higher than two lines, from the first layout on', () => {
    measuredLines();
    const seen: number[] = [];
    render(<Watched seen={seen} />);
    expect(seen[0]).toBeLessThanOrEqual(3);
    expect(items()).toEqual(['Ada', 'Bo', 'Cy', 'Dee', 'Eve', 'and 7 more']);
  });

  it('all show where nothing can be measured', () => {
    render(<FittedNames names={NAMES} total={12} me={null} />);
    expect(items()).toEqual([...NAMES, 'and 4 more']);
  });
});
