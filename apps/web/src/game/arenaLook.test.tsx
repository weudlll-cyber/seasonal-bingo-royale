// @vitest-environment jsdom
/**
 * @file   apps/web/src/game/arenaLook.test.tsx
 * @module web/game
 * @brief  The arena look's parts: last numbers, who moved up, the won pill, the draw's dressing.
 *
 * Responsibility: "Last numbers" shows the five draws before the current ball, newest first, and
 *                 keeps the newest for the tests and screen readers; in the pause the newest
 *                 five; a row that moved up since the draw before is named until the next
 *                 draw; a pattern turning to "mine" shows the pill in a status region ("First
 *                 <pattern>! +n" when the player was first, with the points the server awarded)
 *                 and one already won at the start does not; a draw plays the machine's animation only
 *                 when it arrives later (never at mount, never within the animation's length);
 *                 the drum spins fast as a drawn ball leaves, before a timed draw and in the speed
 *                 window's last second, and not for ever; the speed-window bar mounts once per
 *                 draw and runs shorter by how late its update came, ending with the server's
 *                 window; the speed-window line names the match's own window from the landing.
 * Depends on:     @testing-library/react, ./LastNumbers, ./PatternWon, ./useDrawArrival, ./drumSim,
 *                 ./useLanding,
 *                 ./useDrumMotion,
 *                 ../components/useRankMoves, ../test/quickTestFixture
 * Spec:           docs/spec/01-game-design.md §13
 */
import { act, cleanup, render, renderHook, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { useRankMoves } from '../components/useRankMoves.js';
import type { PlaybackView } from '../playback.js';
import { royaleFixture } from '../test/quickTestFixture.js';
import { CountUp } from '../components/CountUp.js';
import { PatternsPanel } from '../components/PatternsPanel.js';
import { TapGrid } from '../components/OwnerCard.js';
import { BallMachine } from './BallMachine.js';
import { BallRain, playerWon, RAIN_MS } from './BallRain.js';
import { CurrentBall } from './CurrentBall.js';
import { DRUM_BALLS } from './drumSim.js';
import { drawIsNear, WIND_UP_MS } from './useDrumMotion.js';
import { prizeName } from './labels.js';
import { LastNumbers } from './LastNumbers.js';
import { PatternWon } from './PatternWon.js';
import { useDrawArrival } from './useDrawArrival.js';
import { lateBehindServer } from './useLanding.js';
import { PlayerRanking } from '../components/PlayerRanking.js';

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const DRAWS = [1, 16, 31, 46, 61, 75, 2];

describe('last numbers', () => {
  it('shows the five draws before the current ball, newest first', () => {
    render(<LastNumbers draws={DRAWS} speedWindowMs={3000} showWindow={false} paused={false} />);
    const balls = document.querySelectorAll('.last-ball');
    expect([...balls].map((b) => b.getAttribute('data-item'))).toEqual([
      '75',
      '61',
      '46',
      '31',
      '16',
    ]);
    expect(screen.getByTestId('draw-newest').getAttribute('data-item')).toBe('2');
  });

  // 2026-12-08: the window runs from the landing, with the match's own length.
  it('names the speed window from when the ball lands, with the configured seconds', () => {
    render(<LastNumbers draws={DRAWS} speedWindowMs={4500} showWindow paused={false} />);
    expect(screen.getByText('Speed window: 4.5 s from when the ball lands')).toBeTruthy();
  });

  it('keeps every draw as a child of the ticker, as the plain ticker does (the play-throughs count them)', () => {
    render(<LastNumbers draws={DRAWS} speedWindowMs={3000} showWindow={false} paused={false} />);
    expect(screen.getByTestId('draw-ticker').children).toHaveLength(DRAWS.length);
    expect(document.querySelectorAll('.last-older')).toHaveLength(1);
  });

  it('shows the newest five in the pause, with no newest mark', () => {
    render(<LastNumbers draws={DRAWS} speedWindowMs={3000} showWindow={false} paused />);
    const balls = document.querySelectorAll('.last-ball');
    expect([...balls].map((b) => b.getAttribute('data-item'))).toEqual([
      '2',
      '75',
      '61',
      '46',
      '31',
    ]);
    expect(screen.queryByTestId('draw-newest')).toBeNull();
  });

  it('shows the column letter and the number as two parts, and read as one label', () => {
    render(<LastNumbers draws={[70, 5]} speedWindowMs={3000} showWindow={false} paused />);
    const ball = document.querySelector('.last-ball[data-item="70"]');
    expect(ball?.querySelector('.last-ball__letter')?.textContent).toBe('O');
    expect(ball?.textContent).toBe('O70O 70');
  });

  it('has its heading only over a listed ball, not while the current ball is the only one', () => {
    const none = { speedWindowMs: 3000, showWindow: false, paused: false };
    const { rerender } = render(<LastNumbers draws={[]} {...none} />);
    expect(screen.queryByText('Last numbers')).toBeNull();
    // Draw 1: the current ball shows it, nothing is listed under the heading yet.
    rerender(<LastNumbers draws={[7]} {...none} />);
    expect(screen.queryByText('Last numbers')).toBeNull();
    rerender(<LastNumbers draws={[7, 8]} {...none} />);
    expect(screen.getByText('Last numbers')).toBeTruthy();
    // The pause between rounds lists the newest draw as well.
    rerender(<LastNumbers draws={[7]} {...none} paused />);
    expect(screen.getByText('Last numbers')).toBeTruthy();
  });
});

describe('who moved up', () => {
  it('names a row ranked higher than after the draw before, until the next draw', () => {
    const { result, rerender } = renderHook(({ names, draws }) => useRankMoves(names, draws), {
      initialProps: { names: ['a', 'b', 'c'], draws: 1 },
    });
    expect([...result.current]).toEqual([]);
    rerender({ names: ['c', 'a', 'b'], draws: 2 });
    expect([...result.current]).toEqual(['c']);
    // The same draw, the order changes again: the mark stays as it was.
    rerender({ names: ['c', 'b', 'a'], draws: 2 });
    expect([...result.current]).toEqual(['c']);
    // The next draw leaves the order as the last draw did: nobody moved since then.
    rerender({ names: ['c', 'a', 'b'], draws: 3 });
    expect([...result.current]).toEqual([]);
  });
});

// The "▲" takes width: a row without it keeps the place free, so no row widens the standings
// when somebody moves up (played match of 2026-12-13: the column stuck out of the arena).
describe('the place of the moved mark', () => {
  const row = (moved: boolean | undefined) =>
    render(
      <PlayerRanking
        rows={[
          {
            key: 'a',
            place: 1,
            name: 'a',
            note: '0 pts',
            seasons: null,
            ...(moved === undefined ? {} : { movedUp: moved }),
          },
        ]}
        label="Standings rows"
        scroll={false}
      />,
    ).container.querySelector('.rank-moved');

  it('is kept empty in a row that stayed, and only where movement is shown', () => {
    expect(row(false)?.getAttribute('aria-hidden')).toBe('true');
    expect(row(false)?.textContent).toBe('');
    expect(row(true)?.textContent).toBe('▲');
    expect(row(undefined)).toBeNull();
  });
});

describe('the won pill', () => {
  const result = royaleFixture();
  const key = result.stagePlan[0]?.activePatterns[0] ?? 'row';
  const viewWith = (
    mine: boolean,
    award?: { readonly points: number; readonly first: boolean },
  ): PlaybackView =>
    ({
      roundStage: 0,
      roundPatterns: { [key]: { mine, firsts: [], ...(award === undefined ? {} : { award }) } },
    }) as unknown as PlaybackView;

  it('shows a pill when a pattern turns to mine', () => {
    const { rerender } = render(<PatternWon result={result} view={viewWith(false)} />);
    expect(screen.getByTestId('pattern-won').textContent).toBe('');
    rerender(<PatternWon result={result} view={viewWith(true)} />);
    expect(screen.getByTestId('pattern-won').textContent).toMatch(/! \+\d+$/);
    expect(screen.getByRole('status')).toBe(screen.getByTestId('pattern-won'));
    // The pill moves (it scales in and floats up): marked for the played match (kit K171).
    expect(document.querySelector('.pattern-won')?.hasAttribute('data-sk-motion')).toBe(true);
  });

  it('says "First <pattern>! +n" with the points the server awarded when the player was first', () => {
    const { rerender } = render(<PatternWon result={result} view={viewWith(false)} />);
    rerender(<PatternWon result={result} view={viewWith(true, { points: 150, first: true })} />);
    expect(screen.getByTestId('pattern-won').textContent).toBe(`First ${prizeName(key)}! +150`);
  });

  it('says "<pattern>! +n" without "First" when someone was faster', () => {
    const { rerender } = render(<PatternWon result={result} view={viewWith(false)} />);
    rerender(<PatternWon result={result} view={viewWith(true, { points: 100, first: false })} />);
    expect(screen.getByTestId('pattern-won').textContent).toBe(`${prizeName(key)}! +100`);
  });

  it('shows none for a pattern already won when the screen opens', () => {
    render(<PatternWon result={result} view={viewWith(true)} />);
    expect(screen.getByTestId('pattern-won').textContent).toBe('');
  });

  it('takes the pill away after 2.4 s', () => {
    vi.useFakeTimers();
    const { rerender } = render(<PatternWon result={result} view={viewWith(false)} />);
    rerender(<PatternWon result={result} view={viewWith(true)} />);
    expect(screen.getByTestId('pattern-won').textContent).not.toBe('');
    act(() => {
      vi.advanceTimersByTime(2_400);
    });
    expect(screen.getByTestId('pattern-won').textContent).toBe('');
  });
});

describe('last numbers, the five places', () => {
  // 2026-12-12: the row holds five places from the first draw, so it never changes size while it fills.
  it('holds five places from the first draw: the empty ones are outlines, not children of the ticker', () => {
    const { rerender } = render(
      <LastNumbers draws={[5]} speedWindowMs={3000} showWindow={false} paused={false} />,
    );
    const filled = () =>
      [...document.querySelectorAll('.last-place')].map((p) => p.getAttribute('data-filled'));
    expect(filled()).toEqual(['false', 'false', 'false', 'false', 'false']);
    expect(screen.getByTestId('draw-ticker').querySelector('.last-place')).toBeNull();
    rerender(
      <LastNumbers draws={[5, 6, 7]} speedWindowMs={3000} showWindow={false} paused={false} />,
    );
    expect(filled()).toEqual(['true', 'true', 'false', 'false', 'false']);
    rerender(<LastNumbers draws={DRAWS} speedWindowMs={3000} showWindow={false} paused={false} />);
    expect(filled()).toEqual(['true', 'true', 'true', 'true', 'true']);
  });
});

describe('the draw machine', () => {
  it('is a hidden drawing with the drum’s balls, three spokes and no text', () => {
    render(<BallMachine item={undefined} count={0} animate={false} />);
    const machine = screen.getByTestId('ball-machine');
    expect(machine.getAttribute('aria-hidden')).toBe('true');
    expect(machine.querySelectorAll('.machine-ball')).toHaveLength(DRUM_BALLS);
    expect(machine.querySelectorAll('.bm-spoke')).toHaveLength(3);
    expect(machine.textContent).toBe('');
    expect(machine.querySelector('.machine-drop')).toBeNull();
  });

  it("shows the small ball of a draw, in the draw's tone, only while it is dressed", () => {
    const { rerender } = render(<BallMachine item={52} count={4} animate />);
    expect(document.querySelector('.machine-drop')?.getAttribute('data-tone')).toBe('winter');
    rerender(<BallMachine item={52} count={4} animate={false} />);
    expect(document.querySelector('.machine-drop')).toBeNull();
  });
});

describe('when the drum spins fast', () => {
  it('as the drawn ball leaves, and before the next timed draw', () => {
    expect(drawIsNear(200, 8_000, null)).toBe(true);
    expect(drawIsNear(3_000, 8_000, null)).toBe(false);
    expect(drawIsNear(8_000 - WIND_UP_MS, 8_000, null)).toBe(true);
    expect(drawIsNear(7_900, 8_000, null)).toBe(true);
  });

  it('not for ever when a timed draw is late', () => {
    expect(drawIsNear(20_000, 8_000, null)).toBe(false);
  });

  it('in the last second of the speed window when the host draws (no fixed gap)', () => {
    expect(drawIsNear(3_000, null, 5_000)).toBe(false);
    expect(drawIsNear(4_500, null, 5_000)).toBe(true);
    expect(drawIsNear(6_000, null, 5_000)).toBe(false);
    expect(drawIsNear(6_000, null, null)).toBe(false);
  });
});

describe('the draw animation', () => {
  it('plays for a draw that arrives later, not for one there at mount', () => {
    const { result, rerender } = renderHook(({ n }) => useDrawArrival(n, 2_200, true), {
      initialProps: { n: 3 },
    });
    expect(result.current).toBe(false);
    rerender({ n: 4 });
    expect(result.current).toBe(true);
  });

  it('skips a draw that follows another within the animation, and plays none when not allowed', () => {
    const { result, rerender } = renderHook(({ n }) => useDrawArrival(n, 2_200, true), {
      initialProps: { n: 3 },
    });
    rerender({ n: 4 });
    rerender({ n: 5 });
    expect(result.current).toBe(false);
    const off = renderHook(({ n }) => useDrawArrival(n, 2_200, false), { initialProps: { n: 1 } });
    off.rerender({ n: 2 });
    expect(off.result.current).toBe(false);
  });

  // Owner decision of 2026-12-07: the speed window opens when the ball has landed; the bar shows
  // then and runs the whole window.
  it('shows the speed-window bar when the ball has landed, for the whole window', () => {
    const bar = (waitMs: number) => {
      cleanup();
      render(<CurrentBall draws={[5]} speedWindowMs={3_000} roundOver={false} waitMs={waitMs} />);
      const el = document.querySelector<HTMLElement>('.window-bar');
      return [
        el?.style.getPropertyValue('--win-delay'),
        el?.querySelector('span')?.style.getPropertyValue('--win-ms'),
      ];
    };
    expect(bar(2_200)).toEqual(['2200ms', '3000ms']);
    expect(bar(0)).toEqual(['0ms', '3000ms']);
  });

  it('announces the number only when its ball has landed', () => {
    const live = (landed: boolean) => {
      cleanup();
      render(<CurrentBall draws={[5]} speedWindowMs={3_000} roundOver={false} landed={landed} />);
      return document.querySelector('[aria-live]')?.textContent;
    };
    expect(live(false)).toBe('');
    expect(live(true)).toBe('B 5');
  });
});

describe('the speed-window bar (2026-12-08)', () => {
  // A second mount restarted the bar's wait after a late effect (373 ms median on a busy
  // player screen), so the bar showed late.
  it('mounts the bar once per draw', async () => {
    const view = (draws: number[]) => (
      <CurrentBall draws={draws} speedWindowMs={3_000} roundOver={false} waitMs={2_200} />
    );
    const { container, rerender } = render(view([5]));
    let mounts = 0;
    const seen = new MutationObserver((records) => {
      for (const r of records)
        for (const n of r.addedNodes)
          if (n instanceof HTMLElement && n.matches('.window-bar')) mounts += 1;
    });
    seen.observe(container, { subtree: true, childList: true });
    rerender(view([5, 20]));
    await Promise.resolve();
    seen.disconnect();
    expect(mounts).toBe(1);
  });

  // Owner decision of 2026-12-08: an update 300 ms behind the server's draw gives a bar 300 ms
  // shorter that ends with the server's window, on any clock offset.
  it('runs shorter by how late the update came and ends with the server window', () => {
    for (const offsetMs of [0, 5_000, -2_000]) {
      // This page: performance.now() 10 000 is epoch 1 000 000; the server drew 300 ms earlier.
      const now = { perf: 10_000, epoch: 1_000_000 };
      const drawnAtServer = now.epoch + offsetMs - 300;
      const landsAt = drawnAtServer + 2_200;
      const late = lateBehindServer(now.perf, 2_200, { landsAt, offsetMs }, now);
      expect(late).toBe(300);
      cleanup();
      render(
        <CurrentBall
          draws={[5]}
          speedWindowMs={3_000}
          roundOver={false}
          waitMs={2_200}
          lateMs={late}
        />,
      );
      const bar = document.querySelector<HTMLElement>('.window-bar span');
      expect(bar?.style.getPropertyValue('--win-ms')).toBe('2700ms');
      // The bar ends at its arrival + landing + 2.7 s: the server's landing + the 3 s window.
      const serverLandsHere = now.perf - (now.epoch + offsetMs - landsAt);
      expect(now.perf + 2_200 + 2_700).toBe(serverLandsHere + 3_000);
    }
    // Without the server's landing or the clock offset the bar runs the whole window.
    expect(lateBehindServer(0, 2_200, { landsAt: undefined, offsetMs: 0 })).toBe(0);
    expect(lateBehindServer(0, 2_200, { landsAt: 5, offsetMs: null })).toBe(0);
  });
});

describe('one to go', () => {
  const result = royaleFixture();
  const key = result.stagePlan[0]?.activePatterns[0] ?? 'rows-1';
  const view = { roundStage: 0, roundOver: false, roundPatterns: {} } as unknown as PlaybackView;

  it('pulses the pattern line the server says is one number away, and says so to a screen reader', () => {
    const one = { ...result, ownOneToGo: [{ prize: key, cardIndex: 0, cells: [3] }] };
    render(<PatternsPanel result={one} view={view} />);
    const row = screen.getByTestId(`pattern-${key}`);
    expect(row.className).toContain('is-togo');
    expect(row.textContent).toContain('one to go');
  });

  it('has no cue without the server saying so, or once the round is over', () => {
    const { rerender } = render(<PatternsPanel result={result} view={view} />);
    expect(screen.getByTestId(`pattern-${key}`).className).not.toContain('is-togo');
    const one = { ...result, ownOneToGo: [{ prize: key, cardIndex: 0, cells: [3] }] };
    rerender(<PatternsPanel result={one} view={{ ...view, roundOver: true }} />);
    expect(screen.getByTestId(`pattern-${key}`).className).not.toContain('is-togo');
  });

  it('marks only the open cells the server names as data-togo', () => {
    const card = result.players.find((p) => p.card !== null)?.card;
    if (card === undefined || card === null) throw new Error('fixture without a card');
    const marks = card.cells.map((_c, i) => i === 4);
    render(<TapGrid card={card} marks={marks} lastTapped={null} onTap={vi.fn()} toGo={[3, 4]} />);
    expect(screen.getByTestId('owner-cell-3').getAttribute('data-togo')).toBe('true');
    expect(screen.getByTestId('owner-cell-4').getAttribute('data-togo')).toBeNull();
    expect(screen.getByTestId('owner-cell-5').getAttribute('data-togo')).toBeNull();
  });
});

describe('points count up', () => {
  it('shows the first value at once and rolls to a new one, final value for a screen reader', () => {
    vi.useFakeTimers();
    const { rerender, container } = render(<CountUp value={10} />);
    expect(container.textContent).toBe('10');
    rerender(<CountUp value={50} />);
    act(() => {
      vi.advanceTimersByTime(100);
    });
    // On its way: the moving digits are hidden from a screen reader, the final value is there.
    expect(container.querySelector('[aria-hidden="true"]')).not.toBeNull();
    // It holds its width from the first frame: a fit that measures during the roll sees the row as
    // it will be (played match of 2026-12-14: the standings ran past the arena).
    expect(container.querySelector('.count-up > .count-up-final')?.textContent).toBe('50');
    act(() => {
      vi.advanceTimersByTime(900);
    });
    expect(container.textContent).toBe('50');
  });

  it('never leaves the way between the two values, whatever time a frame carries', () => {
    // A frame's time can be older than the moment the roll was started (a late frame).
    let frame: FrameRequestCallback = () => undefined;
    vi.stubGlobal('requestAnimationFrame', (step: FrameRequestCallback) => {
      frame = step;
      return 1;
    });
    const { rerender, container } = render(<CountUp value={60} />);
    rerender(<CountUp value={604} />);
    act(() => {
      frame(performance.now() - 1_000);
    });
    expect(container.querySelector('[aria-hidden="true"]')?.textContent).toBe('60');
    vi.unstubAllGlobals();
  });
});

describe('the ball rain', () => {
  it('falls once for a win, takes no taps, is hidden from screen readers and then goes', () => {
    vi.useFakeTimers();
    const { rerender } = render(<BallRain won={false} />);
    expect(screen.queryByTestId('ball-rain')).toBeNull();
    rerender(<BallRain won />);
    const rain = screen.getByTestId('ball-rain');
    expect(rain.getAttribute('aria-hidden')).toBe('true');
    expect(rain.querySelectorAll('.rain-ball').length).toBeGreaterThan(5);
    act(() => {
      vi.advanceTimersByTime(RAIN_MS + 50);
    });
    expect(screen.queryByTestId('ball-rain')).toBeNull();
    // Still won: it does not start again.
    rerender(<BallRain won />);
    expect(screen.queryByTestId('ball-rain')).toBeNull();
  });

  it('names a win: the full card of a classic match, first place at the end of a royale one', () => {
    const me = { accountId: 'me', isOwner: true };
    const classic = {
      owners: [me],
      finished: false,
      standings: [],
      prizeWinners: { fullCard: { decided: 'draw 40', accountIds: ['me'] } },
    } as unknown as PlaybackView;
    expect(playerWon('classic', classic)).toBe(true);
    const royale = {
      owners: [me],
      finished: true,
      standings: [me],
      prizeWinners: {},
    } as unknown as PlaybackView;
    expect(playerWon('royale', royale)).toBe(true);
    expect(playerWon('royale', { ...royale, finished: false })).toBe(false);
  });
});
