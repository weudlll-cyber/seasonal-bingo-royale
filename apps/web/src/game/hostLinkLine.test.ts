/**
 * @file   apps/web/src/game/hostLinkLine.test.ts
 * @module web/game
 * @brief  The host link's line on a phone: under the title, beside the progress, none without a link.
 *
 * Responsibility: on a phone the wrapper of the host link is a full-width line of its own
 *                 (./arena.css); for a player, who has no link, the wrapper is empty and must not
 *                 draw that line, or the head grew by one gap and the card's bottom passed the
 *                 window (playerFit.spec.ts, 360x640, CI of PR #105). Reads the CSS text: the
 *                 browser spec proves the height.
 * Depends on:     vitest, node:fs, ./arena.css
 * Spec:           docs/concepts/arena-look.md
 */
import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

const css = readFileSync(new URL('./arena.css', import.meta.url), 'utf8');

describe('the empty host link wrapper', () => {
  it('is not drawn on a phone', () => {
    expect(css).toMatch(/\.arena-head__host:empty\s*\{[^}]*display:\s*none/);
  });
});

describe('the host link line', () => {
  it('breaks under the title and shares its line with the progress', () => {
    // A zero-height full-width item ends the title's line; the link and the progress follow it.
    expect(css).toMatch(/\.arena-head::after\s*\{[^}]*flex-basis:\s*100%[^}]*height:\s*0/);
    expect(css).toMatch(/\[data-testid='arena-progress'\]\s*\{[^}]*flex:\s*1 1 10rem/);
  });
});

// Owner fault of 2026-12-17: at 390 px the title broke inside a word ("Previe / w: you play").
describe("the match's title on a phone", () => {
  it('breaks a word only where the word is longer than the line', () => {
    const rule = /\.arena > \.arena-head h1\s*\{([^}]*)\}/.exec(css)?.[1] ?? '';
    // Its least width stays its longest word, held to the line; `anywhere` and 0 let it go under.
    expect(rule).toContain('overflow-wrap: break-word;');
    expect(rule).toContain('max-width: 100%;');
    expect(rule).not.toContain('min-width: 0');
  });
});
