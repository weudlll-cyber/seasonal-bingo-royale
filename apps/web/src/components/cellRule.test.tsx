// @vitest-environment jsdom
/**
 * @file   apps/web/src/components/cellRule.test.tsx
 * @module web
 * @brief  The one rule for card cells: what a season cell shows before and after its mark.
 *
 * Responsibility: an unmarked season cell keeps the coloured season icon and its season ring; a
 *                 marked one draws the icon as the one-colour silhouette in the cell's ink so it
 *                 stays visible on its own colour, and screen readers read the season either way
 *                 (owner decision of 2026-12-06).
 * Depends on:     @testing-library/react, ./OwnerCard (TapGrid), ../types
 * Spec:           docs/spec/01-game-design.md §4, §13
 */
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import type { Card } from '../types.js';
import { TapGrid } from './OwnerCard.js';

afterEach(cleanup);

// 25 numbered cells; the four season cells at 1, 7, 13 and 19 (one per row and column).
const card: Card = {
  cells: Array.from({ length: 25 }, (_v, i) =>
    i === 12 ? { kind: 'free' as const } : { kind: 'number' as const, value: i + 1 },
  ),
  seasonCells: [1, 7, 13, 19],
};

function grid(marks: readonly boolean[]): void {
  render(<TapGrid card={card} marks={marks} lastTapped={null} onTap={() => undefined} />);
}

describe('a season cell', () => {
  it('keeps its coloured icon and ring until it is marked, and says its season', () => {
    grid(Array.from({ length: 25 }, () => false));
    const cell = screen.getByTestId('owner-cell-1');
    expect(cell.getAttribute('data-season')).toBe('spring');
    expect(cell.querySelector('[data-sk-season="spring"]')).not.toBeNull();
    expect(cell.querySelector('[data-sk-mono]')).toBeNull();
    expect(screen.getAllByRole('img', { name: 'Spring' }).length).toBeGreaterThan(0);
  });

  it('draws its icon as the ink silhouette once marked, still named', () => {
    grid(Array.from({ length: 25 }, (_v, i) => i === 1));
    const cell = screen.getByTestId('owner-cell-1');
    expect(cell.getAttribute('data-marked')).toBe('true');
    expect(cell.querySelector('[data-sk-mono]')).not.toBeNull();
    expect(screen.getAllByRole('img', { name: 'Spring' }).length).toBeGreaterThan(0);
  });
});
