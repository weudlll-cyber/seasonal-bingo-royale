/**
 * @file   apps/web/src/game/ordinal.test.ts
 * @module web/game
 * @brief  A place as an English ordinal.
 *
 * Depends on: vitest, ./ordinal
 * Spec:       docs/spec/01-game-design.md §13
 */
import { describe, expect, it } from 'vitest';

import { ordinal } from './ordinal.js';

describe('ordinal', () => {
  it('uses st, nd and rd after 1, 2 and 3', () => {
    expect([1, 2, 3, 21, 22, 23, 101].map(ordinal)).toEqual([
      '1st',
      '2nd',
      '3rd',
      '21st',
      '22nd',
      '23rd',
      '101st',
    ]);
  });

  it('uses th for the rest, and for the teens', () => {
    expect([4, 10, 11, 12, 13, 14, 111, 112, 113, 200].map(ordinal)).toEqual([
      '4th',
      '10th',
      '11th',
      '12th',
      '13th',
      '14th',
      '111th',
      '112th',
      '113th',
      '200th',
    ]);
  });
});
