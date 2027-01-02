/**
 * @file   apps/web/src/noFixedColours.test.ts
 * @module web
 * @brief  No component hard-codes a colour: every screen works in the light and dark theme.
 *
 * Responsibility: the kit's guard (`findFixedColours`) over every .tsx file of the client (the
 *                 Test a match included): colours come from the @sbr/ui and kit tokens (the season
 *                 colours from ./types). A fixed dark colour would break the light theme.
 * Depends on:     @seasonal/kit/testing
 * Spec:           docs/spec/01-game-design.md §13
 */
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { findFixedColours } from '@seasonal/kit/testing';
import { describe, expect, it } from 'vitest';

// The fixed colours the stylesheets keep. Drawing, not theme; a new one is a new decision.
// Whole files: the gloss of balls and medals, the rain and the ball machine's palette.
const ART_FILES = ['glossBall.css', 'arenaRain.css', 'ballMachineArt.css', 'playerRanking.css'];
// By file and value: white discs under the marks and the lilac of the chat look.
const ART_COLOURS = [
  'account.css #fff',
  'arenaCards.css #fff',
  'watch.css #fff',
  'arenaLook.css #9a7fd1',
];

const ROOT = path.dirname(fileURLToPath(import.meta.url));

describe('theme-safe components', () => {
  it('uses tokens, never a fixed hex colour, in every component', () => {
    expect(findFixedColours([ROOT])).toEqual([]);
  });

  // The stylesheets too (owner proposal of 2026-12-23).
  it('keeps the fixed hex colours of the stylesheets to the named ones', () => {
    const found = findFixedColours([ROOT], { extensions: ['.css'] }).map((line) => {
      const [where = '', value = ''] = line.split(' ');
      return `${path.basename(where.replace(/:\d+$/, ''))} ${value}`;
    });
    const loose = found.filter(
      (item) => !ART_COLOURS.includes(item) && !ART_FILES.some((file) => item.startsWith(file)),
    );
    expect(loose).toEqual([]);
  });
});
