/**
 * @file   apps/web/src/game/lobbyStack.test.ts
 * @module web/game
 * @brief  The phone's lobby screens (the host's open console, the waiting room): one gap size.
 *
 * Responsibility: on a phone the stack's gap was added to the paragraphs' own margins and the
 *                 panels' padding, so the blocks stood 20, 31 or 55 px apart (owner answer of
 *                 2026-12-15); the rule must set the gap once and take the margins and the padding
 *                 out. Reads the CSS text: the pictures at 390x844 prove the sizes.
 * Depends on:     vitest, node:fs, ./lobbyStack.css
 * Spec:           docs/concepts/arena-look.md
 */
import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

const css = readFileSync(new URL('./lobbyStack.css', import.meta.url), 'utf8');

describe('the phone lobby stack', () => {
  it('has one gap for the whole stack', () => {
    expect(css).toMatch(/--lobby-gap:\s*var\(--sk-space-2\)/);
    expect(css).toMatch(/\.host-lobby__info\s*\{[^}]*gap:\s*var\(--lobby-gap\)/);
    expect(css).toMatch(/\.waiting-main\)[^{]*\{[^}]*gap:\s*var\(--lobby-gap\)/);
  });

  it('keeps the rows at the top, so a short room does not share its spare height out', () => {
    expect(css).toMatch(/:is\(\.waiting, \.host-console\)\s*\{[^}]*align-content:\s*start/);
  });

  it('takes the blocks own margins and the panels padding out', () => {
    expect(css).toMatch(/> \*\s*\{[^}]*margin-block:\s*0/);
    expect(css).toMatch(/\.sk-panel\s*\{[^}]*padding-block:\s*0/);
  });
});
