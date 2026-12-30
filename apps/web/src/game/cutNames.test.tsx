// @vitest-environment jsdom
/**
 * @file   apps/web/src/game/cutNames.test.tsx
 * @module web/game
 * @brief  The cut's names are the server's, then "and N more" for the others.
 *
 * Responsibility: every name the server sends is listed (up to eight), the viewer's own marked
 *                 `data-sk-own`; the players it does not name are one line, "and N more", in
 *                 the compact card as in the wide one.
 * Depends on:     @testing-library/react, ./InterludeCards
 * Spec:           docs/spec/01-game-design.md §7 (D20)
 */
import type { RoundRecap } from '@sbr/contracts';
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { RecapCardBody } from './InterludeCards.js';

const NAMES = ['Ada', 'Bo', 'Cy', 'Dee', 'Eve', 'Fin', 'Gus', 'Hal'];
const cutOf = (outCount: number): RoundRecap =>
  ({ cut: { outCount, out: NAMES, saved: [] } }) as unknown as RoundRecap;

afterEach(cleanup);

const items = (): string[] =>
  [...document.querySelectorAll('.interlude-names li')].map((li) => li.textContent);

describe("the cut's names", () => {
  it.each([false, true])('list every name and count the others in (compact: %s)', (compact) => {
    render(<RecapCardBody card="cut" recap={cutOf(12)} me={null} compact={compact} />);
    expect(items()).toEqual([...NAMES, 'and 4 more']);
  });

  it('have no "more" line where the server named everyone', () => {
    render(<RecapCardBody card="cut" recap={cutOf(8)} me={null} compact />);
    expect(items()).toEqual(NAMES);
  });

  it("mark the viewer's own name", () => {
    render(<RecapCardBody card="cut" recap={cutOf(12)} me="Hal" compact />);
    const own = [...document.querySelectorAll('.interlude-names [data-sk-own]')];
    expect(own.map((li) => li.textContent)).toEqual(['Hal']);
  });
});
