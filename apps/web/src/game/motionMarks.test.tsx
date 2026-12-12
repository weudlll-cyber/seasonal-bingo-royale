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

import { RankRow } from '../components/RankRow.js';
import { ArenaBall } from './ArenaBall.js';
import { BallMachine } from './BallMachine.js';
import { BallRain } from './BallRain.js';
import { CurrentBall } from './CurrentBall.js';
import { useGlide } from './useGlide.js';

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

describe('the speed-window bar', () => {
  const bar = () => document.querySelector('.window-bar');

  it('is marked while it empties: from the landing for the window', () => {
    vi.useFakeTimers();
    render(
      <CurrentBall draws={[5]} speedWindowMs={3_000} showWindow roundOver={false} waitMs={1_000} />,
    );
    expect(marked(bar())).toBe(false);
    act(() => {
      vi.advanceTimersByTime(1_000);
    });
    expect(marked(bar())).toBe(true);
    act(() => {
      vi.advanceTimersByTime(3_000);
    });
    expect(marked(bar())).toBe(false);
    vi.useRealTimers();
  });
});

describe('the watched cards that glide', () => {
  function Box({ order }: { readonly order: readonly string[] }) {
    const box = useGlide<HTMLDivElement>(order.join(' '), 400, false);
    return (
      <div ref={box}>
        {order.map((name) => (
          <span key={name} data-glide={name} />
        ))}
      </div>
    );
  }

  it('are marked while they glide to their new places', () => {
    vi.useFakeTimers();
    // Each child stands 100 px times its index from the left.
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
      this: HTMLElement,
    ) {
      const at = [...(this.parentElement?.children ?? [])].indexOf(this);
      return { left: at * 100, top: 0 } as DOMRect;
    });
    HTMLElement.prototype.animate = vi.fn();
    const { rerender } = render(<Box order={['a', 'b']} />);
    const a = () => document.querySelector('[data-glide="a"]');
    expect(marked(a())).toBe(false);
    rerender(<Box order={['b', 'a']} />);
    expect(marked(a())).toBe(true);
    act(() => {
      vi.advanceTimersByTime(400);
    });
    expect(marked(a())).toBe(false);
    Reflect.deleteProperty(HTMLElement.prototype, 'animate');
    vi.restoreAllMocks();
    vi.useRealTimers();
  });
});

describe('a standings row that moved up', () => {
  it('is marked while it slides and glows, not for as long as it stays moved', () => {
    vi.useFakeTimers();
    render(
      <ol>
        <RankRow
          rank={2}
          name="Ann"
          note="10 pts"
          seasons={null}
          own={false}
          out={false}
          attrs={{}}
          moved
        />
      </ol>,
    );
    const row = () => document.querySelector('.rank-row');
    expect(marked(row())).toBe(true);
    act(() => {
      vi.advanceTimersByTime(1_200);
    });
    expect(marked(row())).toBe(false);
    vi.useRealTimers();
  });
});

describe('the rain of a win', () => {
  it('is marked while it falls', () => {
    render(<BallRain won />);
    expect(marked(screen.getByTestId('ball-rain'))).toBe(true);
  });
});
