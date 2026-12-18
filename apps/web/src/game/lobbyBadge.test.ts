/**
 * @file   apps/web/src/game/lobbyBadge.test.ts
 * @module apps/web/game
 * @brief  The dense row's smaller TEST badge stays in the dense list.
 *
 * Responsibility: the badge after a title is trimmed to the 24 px row only inside `.my-matches--wide`
 *                 (the kit's dense list). On a phone the rows are not dense and the kit's badge keeps
 *                 the padding that leaves its letters room inside the ring (picture check of
 *                 2026-12-18 at 390x844: letters touched the ring). Reads the CSS text; a browser run
 *                 proves the look.
 * Depends on:     vitest, node:fs, ./lobbyWide.css
 * Spec:           docs/spec/01-game-design.md §13
 */
import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

const css = readFileSync(new URL('./lobbyWide.css', import.meta.url), 'utf8');

describe("the lobby's My matches TEST badge", () => {
  it('is trimmed only in the dense (wide) list, not for every row', () => {
    expect(css).toContain('.my-matches--wide .own-match .sk-test-badge {');
    expect(css).not.toContain('.shell-main .own-match .sk-test-badge');
  });
});
