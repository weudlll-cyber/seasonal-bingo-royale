// @vitest-environment jsdom
/**
 * @file   apps/web/src/game/useLanding.test.tsx
 * @module web/game
 * @brief  The newest draw reaches a live screen's view when its ball has landed (01 §6).
 *
 * Responsibility: a draw that arrives while the screen is open rides on the ball at once and
 *                 reaches the view (cards, glow, taps, "Last numbers") after `landingMs`; the
 *                 bar waits that long, counted from when the update reached the page; a draw that
 *                 was there at mount is not held.
 * Depends on:     vitest, @testing-library/react, @sbr/contracts, ./useLanding,
 *                 ../test/quickTestFixture
 * Spec:           docs/spec/01-game-design.md §6, §13
 */
import { DRAW_ANIMATION_MAX_MS } from '@sbr/contracts';
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { royaleFixture } from '../test/quickTestFixture.js';
import type { QuickTestResult } from '../types.js';
import { useLanding } from './useLanding.js';

const full = royaleFixture('manual');
// The log up to (not with) its second draw, and with it.
const second = full.events.findIndex(
  (e, i) => e.type === 'drawMade' && full.events.slice(0, i).some((x) => x.type === 'drawMade'),
);
const upTo = (n: number): QuickTestResult => ({ ...full, events: full.events.slice(0, n) });
// The hook reads only the draw mode, the interval and the mode of the match.
const MATCH = {
  mode: 'realtime',
  settings: { drawMode: 'host', drawIntervalMs: 5_000 },
} as unknown as Parameters<typeof useLanding>[1];

describe('the newest draw at its landing (01 §6, 2026-12-07)', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('rides on the ball at once and reaches the view when the ball has landed', () => {
    const { result, rerender } = renderHook(({ r }) => useLanding(r, MATCH), {
      initialProps: { r: upTo(second) },
    });
    const before = result.current.view?.drawsSoFar.length ?? 0;
    rerender({ r: upTo(second + 1) });
    expect(result.current.view?.drawsSoFar).toHaveLength(before);
    expect(result.current.ball.draws).toHaveLength(before + 1);
    expect(result.current.ball.arrival).toMatchObject({
      fresh: true,
      ms: DRAW_ANIMATION_MAX_MS,
      landed: false,
    });
    act(() => {
      vi.advanceTimersByTime(DRAW_ANIMATION_MAX_MS);
    });
    expect(result.current.view?.drawsSoFar).toHaveLength(before + 1);
    expect(result.current.ball.draws).toHaveLength(before + 1);
    expect(result.current.ball.arrival.landed).toBe(true);
  });

  // 2026-12-08: a render that comes late does not push the landing back.
  it('lands the landing time after the update reached the page, not after the render', () => {
    const { result, rerender } = renderHook(({ r, at }) => useLanding(r, MATCH, at), {
      initialProps: { r: upTo(second), at: undefined as number | undefined },
    });
    const arrived = performance.now() - 1_000;
    rerender({ r: upTo(second + 1), at: arrived });
    expect(result.current.ball.arrival).toMatchObject({ at: arrived, landed: false });
    act(() => {
      vi.advanceTimersByTime(DRAW_ANIMATION_MAX_MS - 1_000 - 1);
    });
    expect(result.current.ball.arrival.landed).toBe(false);
    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(result.current.ball.arrival.landed).toBe(true);
  });

  it('holds nothing that was already there at mount', () => {
    const { result } = renderHook(() => useLanding(upTo(second + 1), MATCH));
    expect(result.current.ball.arrival).toMatchObject({ fresh: false, landed: true });
    expect(result.current.view?.drawsSoFar).toEqual(result.current.ball.draws);
  });
});
