// @vitest-environment jsdom
/**
 * @file   apps/web/src/game/drumAfterFit.test.tsx
 * @module web/game
 * @brief  The drum and the drawn ball start after the fit has settled (kit v0.64.1, K184).
 *
 * Responsibility: on a fitted screen the drum's frame loop starts only once an ancestor carries
 *                 `data-sk-fit-scale`, at once if it already does, and never without `afterFit`
 *                 waiting (the phone's stacked arena has no fit); the drawn ball takes the kit's
 *                 `sk-after-fit` class there and no class of its own timing.
 * Depends on:     vitest, @testing-library/react, ./useDrumMotion, ./CurrentBall
 * Spec:           docs/spec/01-game-design.md §13
 */
import { act, cleanup, render, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { CurrentBall } from './CurrentBall.js';
import { useDrumMotion } from './useDrumMotion.js';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

// A drum inside a screen root, with a frame request that only counts.
function drumIn(root: HTMLElement, afterFit: boolean): { frames: () => number } {
  const request = vi.fn((): number => 1);
  vi.stubGlobal('requestAnimationFrame', request);
  vi.stubGlobal('cancelAnimationFrame', vi.fn());
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  root.append(svg);
  document.body.append(root);
  renderHook(() => {
    useDrumMotion(
      {
        svg: { current: svg },
        spokes: { current: null },
        balls: { current: [] },
        fast: { current: () => false },
        afterFit,
      },
      false,
    );
  });
  return { frames: () => request.mock.calls.length };
}

describe('the drum', () => {
  it('waits for the fit mark, then turns', async () => {
    const root = document.createElement('div');
    const drum = drumIn(root, true);
    expect(drum.frames()).toBe(0);
    act(() => {
      root.dataset['skFitScale'] = '1';
    });
    await vi.waitFor(() => {
      expect(drum.frames()).toBeGreaterThan(0);
    });
  });

  it('turns at once on a screen that is already fitted', () => {
    const root = document.createElement('div');
    root.dataset['skFitScale'] = '1';
    expect(drumIn(root, true).frames()).toBeGreaterThan(0);
  });

  it('turns at once where there is no fit (the phone)', () => {
    expect(drumIn(document.createElement('div'), false).frames()).toBeGreaterThan(0);
  });
});

describe('the drawn ball', () => {
  const ball = (afterFit: boolean): Element | null =>
    render(
      <CurrentBall draws={[7]} speedWindowMs={3000} roundOver={false} arrive afterFit={afterFit} />,
    ).container.querySelector('.ball-arrive');

  it('takes the kit class on a fitted screen only', () => {
    expect(ball(true)?.classList.contains('sk-after-fit')).toBe(true);
    cleanup();
    expect(ball(false)?.classList.contains('sk-after-fit')).toBe(false);
  });
});
