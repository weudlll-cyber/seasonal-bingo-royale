/**
 * @file   apps/web/src/game/useSpaceScale.test.ts
 * @module web/game
 * @brief  Tests of the wide screens' one scale: the space a box has and the kit's scale for it.
 *
 * Responsibility: the reference area is 1, the tighter side decides, a larger root font scales
 *                 the same way, and the kit's scale stays between its floor and full size.
 * Depends on:     vitest, ./useSpaceScale
 * Spec:           docs/concepts/arena-look.md "Scaling rules"
 */
import { describe, expect, it } from 'vitest';
import { fitOf, spaceOf } from './useSpaceScale.js';

describe('spaceOf', () => {
  it('is 1 for the reference game area at a 16 px root font', () => {
    expect(spaceOf(1200, 464, 16)).toBe(1);
  });

  it('takes the tighter side, so the screen fits both ways', () => {
    // 1278x629 under the chat strip: the height decides.
    expect(spaceOf(1198, 373, 16)).toBe(0.804);
    // A tall narrow box: the width decides.
    expect(spaceOf(600, 900, 16)).toBe(0.5);
  });

  it('counts in root-font steps, so a doubled font halves the space', () => {
    expect(spaceOf(1200, 464, 32)).toBe(0.5);
  });
});

describe('fitOf', () => {
  it('follows the space between the kit floor and full size', () => {
    expect(fitOf(0.8)).toBe(0.8);
    expect(fitOf(0.4)).toBe(0.6);
    expect(fitOf(1.5)).toBe(1);
  });
});
