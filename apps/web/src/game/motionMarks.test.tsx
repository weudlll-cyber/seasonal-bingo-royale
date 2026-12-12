// @vitest-environment jsdom
/**
 * @file   apps/web/src/game/motionMarks.test.tsx
 * @module web/game
 * @brief  Parts that move carry data-sk-motion while they move, for the played match (kit K171).
 *
 * Depends on:     vitest, @testing-library/react, ./ArenaBall, ./BallMachine, ./BallRain
 * Spec:           docs/concepts/played-match.md
 */
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ArenaBall } from './ArenaBall.js';
import { BallMachine } from './BallMachine.js';
import { BallRain } from './BallRain.js';

const marked = (node: Element | null): boolean => node?.hasAttribute('data-sk-motion') === true;

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('the flying ball', () => {
  const ball = (landed: boolean) => (
    <ArenaBall
      match={{ settings: { drawMode: 'auto', drawIntervalMs: 8_000 }, mode: 'live' } as never}
      ball={{
        draws: [5],
        arrival: { fresh: true, animate: true, ms: 1_000, at: 0, landed, lateMs: 0 },
      }}
      speedWindowMs={3_000}
      showWindow={false}
      roundOver={false}
      finished={false}
    />
  );
  const current = () => document.querySelector('.arena-machine-ball');

  it('is marked until it has landed', () => {
    const { rerender } = render(ball(false));
    expect(marked(current())).toBe(true);
    rerender(ball(true));
    expect(marked(current())).toBe(false);
  });
});

describe('the drum', () => {
  // The frames the browser would give, run by hand.
  function frames(): (now: number) => void {
    let next: FrameRequestCallback | null = null;
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
      next = cb;
      return 1;
    });
    vi.stubGlobal('cancelAnimationFrame', () => undefined);
    return (now) => {
      act(() => {
        next?.(now);
      });
    };
  }

  it('is marked while it spins fast, and not when it turns calmly', () => {
    const frame = frames();
    render(<BallMachine item={5} count={1} animate={false} />);
    frame(performance.now());
    expect(marked(screen.getByTestId('ball-machine'))).toBe(true);
    frame(performance.now() + 5_000);
    expect(marked(screen.getByTestId('ball-machine'))).toBe(false);
  });

  it('is never marked under reduced motion', () => {
    vi.stubGlobal('matchMedia', () => ({
      matches: true,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    }));
    const frame = frames();
    render(<BallMachine item={5} count={1} animate={false} />);
    frame(performance.now());
    expect(marked(screen.getByTestId('ball-machine'))).toBe(false);
  });
});

describe('the rain of a win', () => {
  it('is marked while it falls', () => {
    render(<BallRain won />);
    expect(marked(screen.getByTestId('ball-rain'))).toBe(true);
  });
});
