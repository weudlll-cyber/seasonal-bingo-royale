/**
 * @file   apps/web/src/game/fitSignature.test.ts
 * @module web/game
 * @brief  The fit signature follows the landed view and only what can change the layout.
 *
 * Depends on:     vitest, ./fitSignature
 * Spec:           docs/concepts/fit-audit.md §12
 */
import { describe, expect, it } from 'vitest';

import type { PlaybackView } from '../playback.js';
import { fitSignature } from './fitSignature.js';

// Only the fields the signature reads.
function viewWith(draws: number, banners = 0): PlaybackView {
  return {
    drawsSoFar: Array.from({ length: draws }, (_, i) => i + 1),
    standings: [],
    banners: Array.from({ length: banners }, () => ({})),
    roundPatterns: {},
  } as unknown as PlaybackView;
}

describe('fitSignature', () => {
  it('does not change with the draws: the row of last numbers holds five places from the first', () => {
    expect(fitSignature(viewWith(0), 'round')).toBe(fitSignature(viewWith(1), 'round'));
    expect(fitSignature(viewWith(2), 'round')).toBe(fitSignature(viewWith(40), 'round'));
  });

  it('changes with the log link count and the screen', () => {
    expect(fitSignature(viewWith(9, 4), 'round')).not.toBe(fitSignature(viewWith(9, 5), 'round'));
    expect(fitSignature(viewWith(9), 'round')).not.toBe(fitSignature(viewWith(9), 'pause'));
  });
});
