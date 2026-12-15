/**
 * @file   apps/web/src/components/ownerStatusFloors.test.ts
 * @module web/components
 * @brief  The standings keep 3 rows, and the large place stands beside the status (CSS text).
 *
 * Responsibility: the large place ("11th") above the status took the height the standings needed for
 *                 their 3 rows (owner answer of 2026-12-15, 1280x630 at 150 %). The place stands
 *                 beside the status body (./matchSide.css), and the standings list never gives way
 *                 below its 3 rows (../game/wideFloors.css). Reads the CSS text: the pictures prove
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
    expect(side).toMatch(/\.owner-status:has\(> \.place-big\)\s*\{[^}]*display:\s*flex/);
  });

  it('never give the list less than its 3 rows', () => {
    const rule = /\.rank-list:not\(\.rank-pinned\)\s*\{([^}]*)\}/.exec(floors)?.[1] ?? '';
    const basis = /flex:\s*1 1 ([^;]+);/.exec(rule)?.[1];
    expect(basis).toBeDefined();
    expect(rule).toContain(`min-height: ${basis ?? ''};`);
  });
});
