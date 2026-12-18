/**
 * @file   apps/web/src/game/lobbyBadge.test.ts
 * @module apps/web/game
 * @brief  The lobby's TEST badge keeps the kit's size, one rule at every width.
 *
 * Responsibility: the badge after a title is the kit's, whole, at every width: squeezed to the dense row's
 *                 24 px (padding 1.6 px) its letters stood on the ring, on the phone and in the dense
 *                 list alike (picture check of 2026-12-18). Only its margins are set, so the row keeps
 *                 its height. Reads the CSS text; a browser run proves the look.
 * Depends on:     vitest, node:fs, ./game.css, ./lobbyWide.css
 * Spec:           docs/spec/01-game-design.md §13
 */
import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

const wide = readFileSync(new URL('./lobbyWide.css', import.meta.url), 'utf8');
const game = readFileSync(new URL('./game.css', import.meta.url), 'utf8');

describe("the lobby's My matches TEST badge", () => {
  it('is the kit badge whole, with no height or padding squeezed at any width', () => {
    expect(wide).not.toContain('sk-test-badge');
    const at = game.indexOf('.own-match .sk-test-badge {');
    expect(at).toBeGreaterThan(-1);
    const rule = game.slice(game.indexOf('{', at) + 1, game.indexOf('}', at));
    expect(rule).not.toMatch(/min-height|padding|height:/);
    expect(rule).toContain('margin-block: -0.125rem;');
  });
});
