/**
 * @file   apps/web/src/components/ownerStatusFloors.test.ts
 * @module web/components
 * @brief  The large place stands beside the status, and no stylesheet floors the standings (CSS text).
 *
 * Responsibility: the large place ("11th") above the status took the height the standings needed for
 *                 their 3 rows (owner answer of 2026-12-15, 1280x630 at 150 %). The place stands
 *                 beside the status body (./matchSide.css), and the standings' floor is the kit's
 *                 (../game/wideFloors.css holds none). Reads the CSS text: the pictures prove
 *                 the heights.
 * Depends on:     vitest, node:fs
 * Spec:           docs/concepts/arena-look.md "Where a part stops shrinking or growing"
 */
import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

const floors = readFileSync(new URL('../game/wideFloors.css', import.meta.url), 'utf8');
const side = readFileSync(new URL('./matchSide.css', import.meta.url), 'utf8');

describe('the owner status and the standings', () => {
  it('stand the large place beside the status body', () => {
    expect(side).toMatch(
      /\.owner-status:has\(> \.place-big\)\s*\{[^}]*grid-template-columns:\s*auto minmax\(min-content, 1fr\)/,
    );
  });

  // The kit's fit reads a part's box, not what runs out of it (K259): the status body holds its content.
  it('keep the status body as wide as its content', () => {
    expect(side).toMatch(/\.owner-status-body\s*\{[^}]*min-width:\s*min-content/);
  });

  // The 3 rows are asked of the kit (../game/leastRows.test.tsx); no stylesheet floors them.
  it('set no list floor in a stylesheet', () => {
    expect(floors).not.toContain('--list-floor');
  });
});
