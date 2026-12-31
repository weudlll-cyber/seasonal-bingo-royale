/**
 * @file   apps/web/src/game/fitSignature.test.ts
 * @module web/game
 * @brief  The fit signature follows the landed view and only what can change the layout.
 *
 * Depends on:     vitest, ./fitSignature
 * Spec:           docs/spec/01-game-design.md §13
 */
import { describe, expect, it } from 'vitest';

import type { PlaybackView } from '../playback.js';
import { fitSignature } from './fitSignature.js';

// The standings' points and each reached pattern's later completions.
interface Rows {
  readonly points?: readonly number[];
  readonly later?: readonly number[];
  // No completion yet in those patterns.
  readonly open?: boolean;
  // How many of the listed players are out.
  readonly out?: number;
}

// Only the fields the signature reads.
function viewWith(
  draws: number,
  banners = 0,
  stage = 0,
  { points = [], later = [], open = false, out = 0 }: Rows = {},
): PlaybackView {
  return {
    currentStage: stage,
    drawsSoFar: Array.from({ length: draws }, (_, i) => i + 1),
    standings: points.map((p, i) => ({ points: p, eliminated: i < out })),
    banners: Array.from({ length: banners }, () => ({})),
    roundPatterns: Object.fromEntries(
      later.map((n, i) => [String(i), { firsts: open ? [] : ['a'], later: n }]),
    ),
  } as unknown as PlaybackView;
}

describe('fitSignature', () => {
  it('does not change with the draws: the row of last numbers holds five places from the first', () => {
    expect(fitSignature(viewWith(0), 'round')).toBe(fitSignature(viewWith(1), 'round'));
    expect(fitSignature(viewWith(2), 'round')).toBe(fitSignature(viewWith(40), 'round'));
  });

  // A refit costs some 300 ms and freezes the drum, and a line is logged with nearly every draw.
  it('changes when the log link appears or its count gains a digit, not with every line', () => {
    const at = (lines: number) => fitSignature(viewWith(9, lines), 'round');
    expect(at(0)).not.toBe(at(1));
    expect(at(4)).toBe(at(5));
    expect(at(9)).not.toBe(at(10));
  });

  it('changes with the screen', () => {
    expect(fitSignature(viewWith(9), 'round')).not.toBe(fitSignature(viewWith(9), 'pause'));
  });

  // In the final an out row names its cut and points: the standings' column is wider.
  it('changes with the stage', () => {
    expect(fitSignature(viewWith(9, 4, 1), 'pause')).not.toBe(
      fitSignature(viewWith(9, 4, 2), 'pause'),
    );
  });

  it('changes when the widest points gain a digit, not with every point', () => {
    const at = (points: number) =>
      fitSignature(viewWith(9, 4, 0, { points: [5, points] }), 'round');
    expect(at(35)).toBe(at(90));
    expect(at(90)).not.toBe(at(100));
  });

  // The cut reaches the screen after the pause began: an out row carries its "out" badge.
  it('changes when a listed player goes out', () => {
    const at = (out: number) => fitSignature(viewWith(9, 4, 0, { points: [5, 7], out }), 'pause');
    expect(at(0)).not.toBe(at(1));
  });

  // Its "first" line names the player and can wrap under the pattern (played match of 2026-12-14).
  it('changes with the first completion of a pattern', () => {
    const at = (open: boolean) => fitSignature(viewWith(9, 4, 0, { later: [0], open }), 'round');
    expect(at(true)).not.toBe(at(false));
  });

  // "Patterns reached": the row's "+1 more" is a new line, a higher count is not.
  it('changes with the first completion after the first of a pattern', () => {
    const at = (later: number) => fitSignature(viewWith(9, 4, 0, { later: [later] }), 'round');
    expect(at(0)).not.toBe(at(1));
    expect(at(1)).toBe(at(5));
  });
});
