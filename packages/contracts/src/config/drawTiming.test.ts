/**
 * @file   packages/contracts/src/config/drawTiming.test.ts
 * @module contracts/config
 * @brief  The draw animation's length (2.2 s at most, half the shortest gap at most) and the
 *         landing that opens the speed window.
 *
 * Depends on: vitest, ./drawTiming
 * Spec:       docs/spec/01-game-design.md §6, §13
 */
import { describe, expect, it } from 'vitest';

import {
  DRAW_ANIMATION_MAX_MS,
  drawAnimationMs,
  landingMs,
  shortestGapMs,
  type DrawPace,
} from './drawTiming.js';

const pace = (over: Partial<DrawPace>): DrawPace => ({
  drawMode: 'auto',
  drawIntervalMs: 5_000,
  ...over,
});

describe('drawAnimationMs', () => {
  it('is capped at 2.2 s on a slow match', () => {
    expect(drawAnimationMs(5_000)).toBe(2_200);
    expect(drawAnimationMs(60_000)).toBe(DRAW_ANIMATION_MAX_MS);
  });

  it('is half the gap where the gap is short', () => {
    expect(drawAnimationMs(4_000)).toBe(2_000);
    expect(drawAnimationMs(3_000)).toBe(1_500);
    expect(drawAnimationMs(2_001)).toBe(1_000);
  });

  it('takes the cap where no gap is fixed or the gap is unusable', () => {
    expect(drawAnimationMs(null)).toBe(DRAW_ANIMATION_MAX_MS);
    expect(drawAnimationMs(0)).toBe(DRAW_ANIMATION_MAX_MS);
    expect(drawAnimationMs(Number.NaN)).toBe(DRAW_ANIMATION_MAX_MS);
  });
});

describe('shortestGapMs', () => {
  it('is the draw interval of a live match', () => {
    expect(shortestGapMs(pace({ drawIntervalMs: 3_000 }), 'realtime')).toBe(3_000);
  });

  it('is the catch-up pace of an asynchronous match, whose interval is long', () => {
    expect(shortestGapMs(pace({ drawIntervalMs: 15 * 60_000 }), 'async')).toBe(2_000);
  });

  it('is none where the host draws by hand', () => {
    expect(shortestGapMs(pace({ drawMode: 'host' }), 'realtime')).toBeNull();
  });
});

describe('landingMs (the speed window opens when the ball has landed, 2026-12-07)', () => {
  it('is the animation of a live match with an interval', () => {
    expect(landingMs(pace({ drawIntervalMs: 5_000 }), 'realtime')).toBe(2_200);
    expect(landingMs(pace({ drawIntervalMs: 3_000 }), 'realtime')).toBe(1_500);
  });

  it('is the cap where the host draws by hand', () => {
    expect(landingMs(pace({ drawMode: 'host' }), 'realtime')).toBe(DRAW_ANIMATION_MAX_MS);
  });

  it('follows the catch-up pace of an asynchronous match', () => {
    expect(landingMs(pace({ drawIntervalMs: 15 * 60_000 }), 'async')).toBe(1_000);
  });
});
