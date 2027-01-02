// @vitest-environment jsdom
/**
 * @file   apps/web/src/game/motionMarks.test.tsx
 * @module web/game
 * @brief  Parts that move carry data-sk-motion while they move, for the played match (kit K171).
 *
 * Depends on:     vitest, @testing-library/react, ./ArenaBall, ./BallMachine, ./BallRain
 * Spec:           docs/concepts/played-match.md
 */
import { act, render, screen } from '@testing-library/react';
import type { ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { PlayerRanking } from '../components/PlayerRanking.js';
import { useRising } from '../components/useRankMoves.js';
import { ArenaBall } from './ArenaBall.js';
import { BallMachine } from './BallMachine.js';
import { BallRain } from './BallRain.js';
import { CurrentBall } from './CurrentBall.js';
import { useSettle } from './useSettle.js';

const marked = (node: Element | null): boolean => node?.hasAttribute('data-sk-motion') === true;

describe('the flying ball', () => {
  const ball = (landed: boolean) => (
    <ArenaBall
      match={{ settings: { drawMode: 'auto', drawIntervalMs: 8_000 }, mode: 'live' } as never}
      ball={{
        draws: [5],
        arrival: { fresh: true, animate: true, ms: 1_000, at: 0, landed, lateMs: 0, known: false },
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

describe('the speed-window bar of a known draw', () => {
  // Owner answer of 2026-12-15: a number that was already there (a reload, a late join) has no bar.
  it('is not shown for a draw that was already there, and is for the next one', () => {
    const feed = (known: boolean) => (
      <ArenaBall
        match={{ settings: { drawMode: 'auto', drawIntervalMs: 8_000 }, mode: 'live' } as never}
        ball={{
          draws: [5],
          arrival: {
            fresh: false,
            animate: false,
            ms: 1_000,
            at: 0,
            landed: true,
            lateMs: 0,
            known,
          },
        }}
        speedWindowMs={3_000}
        showWindow
        roundOver={false}
        finished={false}
      />
    );
    const { rerender } = render(feed(true));
    expect(document.querySelector('.window-bar')).toBeNull();
    rerender(feed(false));
    expect(document.querySelector('.window-bar')).not.toBeNull();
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

function Box({ order }: { readonly order: readonly string[] }) {
  const box = useSettle<HTMLDivElement>(order.join(' '), 400, false);
  return (
    <div ref={box}>
      {order.map((name) => (
        <span key={name} data-settle={name} />
      ))}
    </div>
  );
}

// The box stands at `frame.left` and is `frame.width` wide; its children follow it, 100 px apart.
function fakeLayout() {
  const frame = { left: 0, width: 600 };
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
    this: HTMLElement,
  ) {
    if (this.dataset['settle'] === undefined) return { ...frame, top: 0, height: 100 } as DOMRect;
    const at = [...(this.parentElement?.children ?? [])].indexOf(this);
    return { left: frame.left + at * 100, top: 0 } as DOMRect;
  });
  const animate = vi.fn();
  HTMLElement.prototype.animate = animate;
  return { frame, animate };
}

// The box changes as given, then the two children swap; what was animated.
function reorderAfter(change: { left: number; width: number }) {
  const { frame, animate } = fakeLayout();
  const { rerender } = render(<Box order={['a', 'b']} />);
  Object.assign(frame, change);
  rerender(<Box order={['b', 'a']} />);
  return animate;
}

describe('the watched cards that settle', () => {
  afterEach(() => {
    Reflect.deleteProperty(HTMLElement.prototype, 'animate');
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it('are marked while they settle at their new places', () => {
    vi.useFakeTimers();
    fakeLayout();
    const { rerender } = render(<Box order={['a', 'b']} />);
    const a = () => document.querySelector('[data-settle="a"]');
    expect(marked(a())).toBe(false);
    rerender(<Box order={['b', 'a']} />);
    expect(marked(a())).toBe(true);
    act(() => {
      vi.advanceTimersByTime(400);
    });
    expect(marked(a())).toBe(false);
  });

  it('fade in at their new places and never travel across a neighbour (a swap crosses)', () => {
    const [frames] = reorderAfter({ left: 200, width: 600 }).mock.calls[0] as [Keyframe[]];
    expect(frames[0]).toEqual({ opacity: 0.2 });
    for (const frame of frames) expect(frame).not.toHaveProperty('transform');
  });

  it('do not settle when the box changed its size: a new layout is not a reorder', () => {
    expect(reorderAfter({ left: 0, width: 400 })).not.toHaveBeenCalled();
  });
});

// The standings' row as ../components/Standings gives it: marked while `useRising` names it.
const MOVED: ReadonlySet<string> = new Set(['Ann']);

function MovedRow(): ReactElement {
  const rising = useRising(MOVED);
  const attrs = { 'data-sk-motion': rising.has('Ann') ? '' : undefined };
  const rows = [{ key: 'Ann', place: 2, name: 'Ann', note: '10 pts', seasons: null, attrs }];
  return <PlayerRanking rows={rows} label="Standings rows" scroll={false} />;
}

describe('a standings row that moved up', () => {
  it('is marked while it slides and glows, not for as long as it stays moved', () => {
    vi.useFakeTimers();
    render(<MovedRow />);
    const row = () => document.querySelector('.sk-rank-row');
    expect(marked(row())).toBe(true);
    act(() => {
      vi.advanceTimersByTime(1_200);
    });
    expect(marked(row())).toBe(false);
    vi.useRealTimers();
  });

  // The slide starts with the class `is-moved`; a mark that came one effect later left a frame of
  // sliding rows that the played match took for rows at rest (run of 2026-12-22, 80 s).
  it('carries the mark in the very render that gives it the slide', () => {
    const html = renderToStaticMarkup(<MovedRow />);
    expect(html).toContain('data-sk-motion');
  });
});

describe('the rain of a win', () => {
  it('is marked while it falls', () => {
    render(<BallRain won />);
    expect(marked(screen.getByTestId('ball-rain'))).toBe(true);
  });
});
