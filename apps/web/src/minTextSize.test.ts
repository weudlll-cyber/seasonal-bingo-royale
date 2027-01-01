/**
 * @file   apps/web/src/minTextSize.test.ts
 * @module web
 * @brief  No text below 14 px at the browser's default font, no card number below 16 px, no cut name.
 *
 * Responsibility: scan every stylesheet and component of the client and @sbr/ui, and the
 *                 @seasonal/kit style files the client loads (KIT_CSS), for fixed font sizes and
 *                 check the floor: text keeps 0.875rem (14 px; the kit's `findSmallText`), card
 *                 numbers (--cell-font) 1rem; sizes computed from a box are left to the e2e fit
 *                 checks. `small` gets the small size, never `smaller`. No text is cut with an
 *                 ellipsis, and a podium name never breaks inside its step (the podium turns into
 *                 rows).
 * Depends on:     @seasonal/kit/testing (reads the source files)
 * Spec:           docs/spec/01-game-design.md §13 (the type scale)
 */
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { findSmallText } from '@seasonal/kit/testing';
import { describe, expect, it } from 'vitest';

const here = (rel: string) => path.resolve(path.dirname(fileURLToPath(import.meta.url)), rel);
const ROOTS = [here('.'), here('../../../packages/ui/src')];
// The kit's style files the client loads (its type sizes are in its tokens.css since B1).
const KIT_CSS = ['tokens.css', 'fit.css', 'call.css', 'frames.css', 'components.css'].map((name) =>
  here(`../node_modules/@seasonal/kit/css/${name}`),
);

function sources(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return sources(full);
    return /\.(css|tsx)$/.test(entry.name) && !entry.name.includes('.test.') ? [full] : [];
  });
}

const allSources = (): string[] => [...ROOTS.flatMap(sources), ...KIT_CSS];

const stripComments = (text: string): string => text.replace(/\/\*[\s\S]*?\*\//g, '');

// The arguments of a function call at the top level of `value` (commas inside brackets kept).
function args(value: string): string[] {
  const inner = value.slice(value.indexOf('(') + 1, value.lastIndexOf(')'));
  const out: string[] = [];
  let depth = 0;
  let part = '';
  for (const ch of inner) {
    if (ch === '(') depth += 1;
    if (ch === ')') depth -= 1;
    if (ch === ',' && depth === 0) {
      out.push(part.trim());
      part = '';
    } else part += ch;
  }
  return [...out, part.trim()];
}

// The smallest size a value can take, in px at a 16 px root; null when it depends on a box.
function floorPx(value: string): number | null {
  const v = value.trim();
  const fixed = /^([\d.]+)(rem|px)$/.exec(v);
  if (fixed !== null) return Number(fixed[1]) * (fixed[2] === 'rem' ? 16 : 1);
  if (/^(max|clamp)\(/.test(v)) return floorPx(args(v)[0] ?? '');
  if (/^var\(/.test(v)) {
    const fallback = args(v)[1];
    return fallback === undefined ? null : floorPx(fallback);
  }
  return null;
}

// Every `font-size:` / `fontSize:` value of the client, with its file and the name it sets.
function fontSizes(names: RegExp): { where: string; value: string }[] {
  return allSources().flatMap((file) =>
    [...stripComments(readFileSync(file, 'utf8')).matchAll(names)].map((m) => ({
      where: `${path.basename(file)}: ${m[1] ?? ''}`,
      value: (m[2] ?? '').replace(/^'|'$/g, ''),
    })),
  );
}

describe('minimum text size', () => {
  it('writes no text size below 14 px', () => {
    expect(findSmallText([...ROOTS, ...KIT_CSS])).toEqual([]);
  });

  it('writes no card number below 16 px (own card and watched cards)', () => {
    const below = fontSizes(/(--cell-font):\s*([^;\n]+)/g)
      .concat(fontSizes(/(fontSize): '(var\(--cell-font[^']*)'/g))
      .filter(({ value }) => (floorPx(value) ?? 99) < 16)
      .map(({ where, value }) => `${where} ${value}`);
    expect(below).toEqual([]);
  });

  // Three places shorten a long name, each keeping at least ten characters, the whole name in its
  // title (owner rules of 2026-12-14 and 2026-12-23): a watched card's name line, the ranked rows'
  // names (playerRanking.css, widePanels.css) and the player's own status in the result (matchSide.css).
  it('cuts a name with an ellipsis only in the places the owner named (fit F7)', () => {
    const cut = allSources()
      .filter((file) =>
        stripComments(readFileSync(file, 'utf8')).includes('text-overflow: ellipsis'),
      )
      .map((file) => path.basename(file));
    expect(cut.sort()).toEqual([
      'matchSide.css',
      'playerRanking.css',
      'watch.css',
      'widePanels.css',
    ]);
  });

  it('never breaks a podium name inside its step: the podium turns into rows instead', () => {
    const podium = stripComments(readFileSync(here('components/podium.css'), 'utf8'));
    const name = /\n\.podium-name \{([^}]*)\}/.exec(podium)?.[1] ?? '';
    expect(name).toContain('white-space: nowrap;');
    expect(podium).not.toContain('overflow-wrap: anywhere');
    // Rows on the kit's phone view, the one switch of the layout (K155 of 2026-12-08; it was a
    // container width of the game's own).
    const rows = /\n:root\[data-sk-view='phone'\] \.podium \{([^}]*)\}/.exec(podium)?.[1] ?? '';
    expect(rows).toContain('grid-template-columns: minmax(0, 1fr);');
    expect(podium).not.toContain('@container');
  });

  it('gives `small` the small size', () => {
    const base = readFileSync(here('../../../packages/ui/src/base.css'), 'utf8');
    expect(base).toMatch(/\nsmall \{[^}]*font-size: var\(--sk-font-size-small\);/);
  });
});
