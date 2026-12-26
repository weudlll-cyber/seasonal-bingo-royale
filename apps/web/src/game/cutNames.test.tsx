// @vitest-environment jsdom
/**
 * @file   apps/web/src/game/cutNames.test.tsx
 * @module web/game
 * @brief  The cut's names in the wide recap stand in a box of their own, then "and N more".
 *
 * Responsibility: the compact card puts every name the server sent, the unnamed players counted into
 *                 "and N more", in the kit's scroll box that keeps two lines in sight; the card of the
 *                 narrow screens is a plain list. The viewer's own name is outlined in both.
 * Depends on:     @testing-library/react, ./InterludeCards
 * Spec:           docs/spec/01-game-design.md §7 (D20)
 */
import type { RoundRecap } from '@sbr/contracts';
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { RecapCardBody } from './InterludeCards.js';

const NAMES = ['Ada', 'Bo', 'Cy', 'Dee', 'Eve', 'Fin', 'Gus', 'Hal'];
const recap = { cut: { outCount: 12, out: NAMES, saved: [] } } as unknown as RoundRecap;

afterEach(cleanup);

const items = (): string[] =>
  [...document.querySelectorAll('.interlude-names li')].map((li) => li.textContent);

describe("the cut's names", () => {
  it('stand in a scroll box that keeps two lines, the unnamed players counted in', () => {
    render(<RecapCardBody card="cut" recap={recap} me={null} compact />);
    const box = document.querySelector('.interlude-names-box');
    expect(box?.classList.contains('sk-scroll-box')).toBe(true);
    expect(box?.getAttribute('data-sk-least-rows')).toBe('2');
    expect(box?.getAttribute('tabindex')).toBe('0');
    expect(items()).toEqual([...NAMES, 'and 4 more']);
  });

  it("outline the viewer's own name", () => {
    render(<RecapCardBody card="cut" recap={recap} me="Hal" compact />);
    expect(document.querySelector('.interlude-names li.is-own')?.textContent).toBe('Hal');
  });

  it('are a plain list on the narrow screens', () => {
    render(<RecapCardBody card="cut" recap={recap} me={null} />);
    expect(document.querySelector('.interlude-names-box')).toBeNull();
    expect(items()).toEqual([...NAMES, 'and 4 more']);
  });
});
