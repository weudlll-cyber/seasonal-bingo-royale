/**
 * @file   apps/web/src/game/arenaOwnGrid.test.ts
 * @module web/game
 * @brief  The phone result's own card stays inside the window (owner's note of 2026-12-15).
 *
 * Responsibility: the `cards` grid area belongs to the play area's named grid only. On the result
 *                 the own cards stand in `.arena-own`, a one-column grid with no areas: an area name
 *                 there made implicit columns and the card stood 236 px from the left, clipped at
 *                 the right edge of a 390 px phone.
 * Depends on:     ./arena.css
 * Used by:        vitest
 * Spec:           docs/concepts/arena-look.md
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const css = readFileSync(new URL('./arena.css', import.meta.url), 'utf8');

describe('the cards grid area', () => {
  it('is set on the play area’s cards only, never on every .arena-cards', () => {
    const rules = [...css.matchAll(/([^{}]*)\{[^}]*grid-area:\s*cards;[^}]*\}/g)];
    expect(rules).toHaveLength(1);
    expect(rules[0]?.[1]).toContain('.arena-play > .arena-cards');
  });
});
