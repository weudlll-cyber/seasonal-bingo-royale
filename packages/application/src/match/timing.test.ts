/**
 * @file   packages/application/src/match/timing.test.ts
 * @module application/match
 * @brief  The starter's timing choices kept inside the rules (01 §5, §6, D9, D12).
 *
 * Responsibility: the missed-number rule defaults to the auto-mark after the default delay
 *                 and never auto-marks inside the speed window; a timed-draw gap is kept
 *                 between landing + longest tap time + 0.3 s and the realtime maximum; the
 *                 owner's cards are computed with the chosen delay, or the default one; a
 *                 draw's ball lands (and its window opens) after half the shortest gap, at
 *                 most 2.2 s: live, host draws, asynchronous catch-up.
 * Depends on:     @sbr/contracts, ./timing
 * Spec:           docs/spec/01-game-design.md §5, §6 (D9, D12)
 */
import {
  ASYNC_CATCH_UP,
  DEFAULT_AUTO_MARK_DELAY_MS,
  DRAW_ANIMATION_MAX_MS,
  REALTIME_DRAW_INTERVAL_MS,
} from '@sbr/contracts';
import { describe, expect, it } from 'vitest';

import { chosenMissedNumbers, delayOf, landingOf, withinDrawRange } from './timing.js';

const WINDOW = 3_000;

describe('the missed-number rule (D9)', () => {
  it('defaults to the auto-mark after the default delay', () => {
    expect(chosenMissedNumbers(undefined, WINDOW)).toEqual({
      kind: 'autoMarkAfter',
      delayMs: Math.max(WINDOW, DEFAULT_AUTO_MARK_DELAY_MS),
    });
  });

  it('keeps noAutoMark and never auto-marks inside the speed window', () => {
    expect(chosenMissedNumbers({ kind: 'noAutoMark' }, WINDOW)).toEqual({ kind: 'noAutoMark' });
    expect(chosenMissedNumbers({ kind: 'autoMarkAfter', delayMs: 1_000 }, WINDOW)).toEqual({
      kind: 'autoMarkAfter',
      delayMs: WINDOW,
    });
  });

  it("computes the owner's cards with the chosen delay, or the default one", () => {
    expect(delayOf({ kind: 'autoMarkAfter', delayMs: 7_000 })).toBe(7_000);
    expect(delayOf({ kind: 'noAutoMark' })).toBe(DEFAULT_AUTO_MARK_DELAY_MS);
  });
});

describe('the timed-draw gap (D12)', () => {
  const missed = { kind: 'autoMarkAfter', delayMs: 5_000 } as const;

  // 2026-12-08: the landing, the longest tap time, then 0.3 s; at most the realtime maximum.
  it('is at least the landing plus the longest tap time plus 0.3 s', () => {
    expect(withinDrawRange(1_000, WINDOW, missed)).toBe(DRAW_ANIMATION_MAX_MS + 5_000 + 300);
    expect(withinDrawRange(10 * 60_000, WINDOW, missed)).toBe(REALTIME_DRAW_INTERVAL_MS.max);
    expect(withinDrawRange(8_000, WINDOW, missed)).toBe(8_000);
    // Without the auto-mark the longest tap time is the speed window: 5.5 s.
    expect(withinDrawRange(1_000, WINDOW, { kind: 'noAutoMark' })).toBe(5_500);
  });

  it('leaves the whole window, landing included, inside every allowed interval', () => {
    const shortest = withinDrawRange(1_000, WINDOW, { kind: 'noAutoMark' });
    const landing = landingOf({
      settings: { drawMode: 'auto', drawIntervalMs: shortest },
      ruleset: { mode: 'realtime' },
    });
    expect(landing + WINDOW).toBeLessThan(shortest);
  });
});

describe("a draw's landing, where its window starts (01 §6, 2026-12-07)", () => {
  const at = (drawMode: 'auto' | 'host', drawIntervalMs: number, mode: 'realtime' | 'async') =>
    landingOf({ settings: { drawMode, drawIntervalMs }, ruleset: { mode } });

  it('is half the live interval, at most the longest animation', () => {
    expect(at('auto', 4_000, 'realtime')).toBe(2_000);
    expect(at('auto', 5_000, 'realtime')).toBe(DRAW_ANIMATION_MAX_MS);
  });

  it('is the longest animation when the host draws by hand', () => {
    expect(at('host', 4_000, 'realtime')).toBe(DRAW_ANIMATION_MAX_MS);
  });

  it("follows an asynchronous match's catch-up pace, not its day-long interval", () => {
    expect(at('auto', 15 * 60_000, 'async')).toBe(ASYNC_CATCH_UP.intervalMs / 2);
  });
});
