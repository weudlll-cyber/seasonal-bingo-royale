/**
 * @file   apps/web/src/game/slideRows.test.ts
 * @module web/game
 * @brief  The standings row that slides up covers the rows it passes (owner answer of 2026-12-15).
 *
 * Responsibility: the stylesheet gives the row that moved up a stacking place above its
 *                 neighbours and, while it slides, an opaque background (a layer under its text
 *                 that fades once the slide is over), so no row shows through another while one
 *                 moves; the layer is invisible at rest and under reduced motion, where
 *                 animations are off. Reads the CSS text: a browser run proves the look
 *                 (docs/concepts/arena-look.md).
 * Depends on:     vitest, node:fs, ./arenaStatus.css, ./arenaLook.css
 * Spec:           docs/concepts/arena-look.md
 */
import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

const read = (name: string): string => readFileSync(new URL(name, import.meta.url), 'utf8');
const look = read('./arenaLook.css');
const status = read('./arenaStatus.css');

// The declarations of the first rule whose selector is exactly `selector`.
function rule(css: string, selector: string): string {
  const at = css.indexOf(`${selector} {`);
  if (at < 0) return '';
  return css.slice(css.indexOf('{', at) + 1, css.indexOf('}', at));
}

describe('the row that slides up', () => {
  it('stands above its neighbours', () => {
    expect(rule(status, '.arena-look .rank-row.is-moved')).toMatch(/z-index:\s*1;/);
  });

  it('has an opaque layer behind its text during the slide, none at rest', () => {
    const layer = rule(
      status,
      '.arena-look .rank-list:not(.rank-pinned) .rank-row.is-moved::before',
    );
    // The colour mixes into the surface, which is opaque in both themes: no alpha anywhere.
    expect(layer).toMatch(/background:\s*var\(--look-slide\);/);
    expect(layer).toMatch(/opacity:\s*0;/);
    expect(look).toMatch(/--look-slide:\s*color-mix\([^;]*var\(--sk-color-surface\)\);/);
    expect(look.match(/--look-slide:[^;]*;/)?.[0]).not.toMatch(/\/\s*\d+%|transparent|rgba/);
  });

  it('keeps the layer opaque for the whole slide and fades it after', () => {
    const fade = status.slice(status.indexOf('@keyframes look-slide-fade'));
    expect(fade).toMatch(/0%,\s*37%\s*\{\s*opacity:\s*1;/);
    expect(fade).toMatch(/100%\s*\{\s*opacity:\s*0;/);
  });
});
