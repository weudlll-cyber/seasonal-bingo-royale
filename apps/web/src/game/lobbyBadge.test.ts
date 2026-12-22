/**
 * @file   apps/web/src/game/lobbyBadge.test.ts
 * @module apps/web/game
 * @brief  The lobby's TEST badge: one rule at every width, with room for its letters.
 *
 * Responsibility: the badge after a title is one rule at every width: squeezed to 17 px (padding 1.6 px)
 *                 its letters stood on the ring, on the phone and in the dense list alike; the kit's 28 px
 *                 crosses the dense row's rules; 22 px (padding 4 px) does neither (picture checks of
 *                 2026-12-18). Reads the CSS text; a browser run proves the look.
 * Depends on:     vitest, node:fs, ./game.css, ./lobbyWide.css
 * Spec:           docs/spec/01-game-design.md §13
 */
import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

const wide = readFileSync(new URL('./lobbyWide.css', import.meta.url), 'utf8');
const game = readFileSync(new URL('./game.css', import.meta.url), 'utf8');

describe("the lobby's My matches TEST badge", () => {
  it('is one rule at every width, 22 px high: padding 4 px, never the 1.6 px that put letters on the ring', () => {
    expect(wide).not.toContain('sk-test-badge');
    const at = game.indexOf('.own-match .sk-test-badge {');
    expect(at).toBeGreaterThan(-1);
    const rule = game.slice(game.indexOf('{', at) + 1, game.indexOf('}', at));
    expect(rule).toContain('padding-block: 0.25rem;');
    expect(rule).toContain('min-height: 0;');
  });
});
