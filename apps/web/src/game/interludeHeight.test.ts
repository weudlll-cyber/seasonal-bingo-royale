/**
 * @file   apps/web/src/game/interludeHeight.test.ts
 * @module web/game
 * @brief  A recap card is as high as its own lines.
 *
 * Responsibility: the cards of the interlude used to lie in one place with the box as high as the
 *                 tallest, and a card had a least height of 9rem, so a one-row card (the climber's)
 *                 stood in empty bands (owner answer of 2026-12-15). Only the current card takes part
 *                 in the layout, and none has a fixed height. Reads the CSS text: the pictures of the
 *                 pause prove the heights.
 * Depends on:     vitest, node:fs, ./interlude.css
 * Spec:           docs/concepts/arena-look.md
 */
import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

const css = readFileSync(new URL('./interlude.css', import.meta.url), 'utf8');

describe('the recap cards', () => {
  it('have no fixed or least height', () => {
    expect(css).not.toMatch(/\.interlude-card\s*\{[^}]*min-height:\s*9rem/);
  });

  it('leave the layout when they are not the current one', () => {
    expect(css).toMatch(/\[data-current='false'\]\s*\{[^}]*display:\s*none/);
  });
});
