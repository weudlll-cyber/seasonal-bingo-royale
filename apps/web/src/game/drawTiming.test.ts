/**
 * @file   apps/web/src/game/drawTiming.test.ts
 * @module web/game
 * @brief  The draw animation's length: 2.2 s at most, half the shortest gap at most.
 *
 * Depends on: vitest, ./drawTiming
 * Spec:       docs/spec/01-game-design.md §13
 */
import { describe, expect, it } from 'vitest';

import { DRAW_ANIMATION_MAX_MS, drawAnimationMs, shortestGapMs } from './drawTiming.js';
import type { MatchSummary } from './liveTypes.js';

const settings = (over: Partial<MatchSummary['settings']>): MatchSummary['settings'] =>
  ({ drawMode: 'auto', drawIntervalMs: 5_000, ...over }) as MatchSummary['settings'];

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
    expect(shortestGapMs(settings({ drawIntervalMs: 3_000 }), 'realtime')).toBe(3_000);
  });

  it('is the catch-up pace of an asynchronous match, whose interval is long', () => {
    expect(shortestGapMs(settings({ drawIntervalMs: 15 * 60_000 }), 'async')).toBe(2_000);
  });

  it('is none where the host draws by hand', () => {
    expect(shortestGapMs(settings({ drawMode: 'host' }), 'realtime')).toBeNull();
  });
});
