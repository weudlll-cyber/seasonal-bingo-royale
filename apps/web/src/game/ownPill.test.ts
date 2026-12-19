/**
 * @file   apps/web/src/game/ownPill.test.ts
 * @module web/game
 * @brief  The player's own pill keeps its whole outline in the scrolling players' list.
 *
 * Responsibility: the players' list scrolls inside its box (overflow clips what lies outside), so the
 *                 outline that marks the own pill is drawn inside the pill's edge; an outline outside
 *                 it was cut at the top of the list (larger test of 2026-12-15). Reads the CSS text:
 *                 a browser run proves the look.
 * Depends on:     vitest, node:fs, ./game.css
 * Spec:           docs/concepts/arena-look.md "The scroll rule of 2026-12-10"
 */
import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

const css = readFileSync(new URL('./game.css', import.meta.url), 'utf8');

describe('the own pill in the players list', () => {
  it('draws its outline inside the pill, where the list cannot cut it', () => {
    const at = css.indexOf('.waiting-players li.is-me {');
    const rule = css.slice(css.indexOf('{', at) + 1, css.indexOf('}', at));
    expect(rule).toMatch(/outline:\s*1px solid/);
    expect(rule).toMatch(/outline-offset:\s*-1px/);
  });
});
