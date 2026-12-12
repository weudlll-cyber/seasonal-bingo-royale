// @vitest-environment jsdom
/**
 * @file   apps/web/src/host/rules.test.tsx
 * @module web/host
 * @brief  The owner's timing rules on screen: D12 (interval), D13 (Draw next lock), D14 and D21 (pause).
 *
 * Responsibility: the match body sends the royale pause choice; the create form refuses
 *                 seconds below landing + window + 0.3 s; the live seconds field
 *                 does not send a too-short interval (the speeds of a new match are checked
 *                 against D12 with its preset, @sbr/contracts speedProblem); Draw next counts down while it
 *                 is locked; the console offers "Start next round" and players read
 *                 "Waiting for the host to start round N" while the match waits for the host;
 *                 in a timed pause (D21) no Draw next, "Round over" and no newest number.
 * Depends on:     @testing-library/react, ./HostDrawControls,
 *                 ./HostConsole, ../game/MatchScreen, ../test/matchFixture, ../test/quickTestFixture,
 *                 ../game/useLiveMatch, ./createForm, ../playback
 * Spec:           docs/spec/01-game-design.md §5, §7.1 (D12, D13, D14, D21)
 */
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { MatchScreen } from '../game/MatchScreen.js';
import type { LiveState, MatchSummary } from '../game/useLiveMatch.js';
import { matchSummary, renderInSession, serveMatch, show } from '../test/matchFixture.js';
import { playbackAt } from '../playback.js';
import { royaleFixture } from '../test/quickTestFixture.js';
import { createBody, INITIAL, intervalMessage } from './createForm.js';
import { HostConsole } from './HostConsole.js';
import { HostDrawControls } from './HostDrawControls.js';

const sent = vi.fn((..._args: unknown[]) => Promise.resolve({ ok: true }));
vi.mock('../game/socket.js', () => ({
  gameSocket: () => ({ on: () => undefined, off: () => undefined, connected: false }),
  intent: (...args: unknown[]) => sent(...args),
  resetSocket: () => undefined,
}));

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  sent.mockClear();
});

// The stacked screens: a phone window, the kit's phone view (useDockView, K155 of 2026-12-08).
beforeEach(() => {
  vi.stubGlobal('innerWidth', 390);
  vi.stubGlobal('innerHeight', 844);
});

// A running royale match with host draws, as the rules tests need it.
function summary(over: Partial<MatchSummary> = {}): MatchSummary {
  return matchSummary({
    code: 'RULES1',
    title: 'Rules',
    status: 'running',
    players: 3,
    settings: {
      markingMode: 'manual',
      missedNumbers: { kind: 'autoMarkAfter', delayMs: 5000 },
      drawMode: 'host',
      drawIntervalMs: 6000,
      roundPause: { kind: 'host' },
      startRule: { kind: 'host' },
      quietHours: null,
      timeZone: 'UTC',
    },
    youHost: true,
    ...over,
  });
}

const serve = serveMatch;

describe('D12: the shortest timed-draw interval', () => {
  it('does not send a too-short interval from the live seconds field', () => {
    const live = {
      match: summary({ settings: { ...summary().settings, drawMode: 'auto' } }),
      view: { ...royaleFixture(), drawIntervalRangeMs: { min: 6000, max: 60_000 } },
    } as unknown as LiveState;
    render(<HostDrawControls live={live} view={playbackAt(royaleFixture(), 0)} />);
    const field = screen.getByTestId('host-seconds');
    fireEvent.change(field, { target: { value: '4' } });
    fireEvent.blur(field);
    expect(sent).not.toHaveBeenCalled();
    expect(screen.getByText(/at least 6 seconds/)).toBeTruthy();
  });

  // 2026-12-08: the landing (2.2 s), the 3 s window, then 0.3 s: the set interval is the pace.
  it('refuses 5 s in a new royale and takes 5.5 s', () => {
    const at = (intervalSec: number) =>
      intervalMessage({ ...INITIAL, draw: { ...INITIAL.draw, intervalSec } });
    expect(at(5)).toBe(
      'Draws need at least 5.5 seconds between them: the ball lands, the longest tap time runs, then 0.3 seconds.',
    );
    expect(at(5.5)).toBeNull();
  });
});

describe('D13: Draw next unlocks with the timed interval', () => {
  it('shows the remaining seconds and stays disabled until then', async () => {
    const live = {
      match: summary({ nextDrawAt: Date.now() + 3_000 }),
      view: { ...royaleFixture(), events: [] },
    } as unknown as LiveState;
    serveMatch(summary());
    await renderInSession(<HostDrawControls live={live} view={playbackAt(royaleFixture(), 0)} />);
    const button = screen.getByTestId<HTMLButtonElement>('host-draw-next');
    expect(button.textContent).toBe('Draw next in 3 s');
    expect(button.disabled).toBe(true);
  });
});

describe('D14: the pause between royale rounds', () => {
  it('sends the chosen pause with a new royale match', () => {
    const body = createBody({
      title: 't',
      gameType: 'royale',
      prizes: new Set(),
      draw: { mode: 'host', intervalSec: null, skipped: false },
      missed: { mode: 'manual', missed: 'noAutoMark', delaySec: 3 },
      leaderboard: null,
      website: false,
      maxPlayers: 20,
      pause: { kind: 'host' },
      start: { kind: 'host' },
    });
    expect(body.roundPause).toEqual({ kind: 'host' });
  });

  it('offers the host "Start next round" and tells players to wait', async () => {
    serve(summary({ waitingForHost: true }));
    await show(<HostConsole code="RULES1" />);
    fireEvent.click(screen.getByTestId('host-next-round'));
    expect(sent).toHaveBeenCalledWith('round.next', { code: 'RULES1' });
    cleanup();
    // The match right after its first cut: round 1 is over, round 2 not started.
    const afterCut = royaleFixture();
    serve(summary({ waitingForHost: true, youHost: false }), {
      ...afterCut,
      events: afterCut.events.slice(0, 11),
    });
    await show(<MatchScreen code="RULES1" />);
    expect(screen.getByTestId('waiting-for-host').textContent).toBe(
      'Waiting for the host to start round 2',
    );
  });
});

describe('D21: a 15 s pause the host can end early', () => {
  // The match right after its first cut, in a timed pause (round 2 starts in 10 s).
  const afterCut = royaleFixture();
  const inPause = { ...afterCut, events: afterCut.events.slice(0, 11) };
  const timed = (over: Partial<MatchSummary> = {}) =>
    summary({
      settings: { ...summary().settings, roundPause: { kind: 'wait', ms: 15_000 } },
      nextRoundAt: Date.now() + 10_000,
      ...over,
    });

  it('offers the host "Start next round now" and no Draw next during the pause', async () => {
    serve(timed(), inPause);
    await show(<HostConsole code="RULES1" />);
    expect(screen.queryByTestId('host-draw-next')).toBeNull();
    expect(screen.queryByText(/Draw next opens/)).toBeNull();
    expect(screen.queryByTestId('host-next-round')).toBeNull();
    expect(screen.queryByTestId('draw-newest')).toBeNull();
    fireEvent.click(screen.getByTestId('host-next-round-now'));
    expect(sent).toHaveBeenCalledWith('round.next', { code: 'RULES1' });
  });

  it('shows players "Round over" and no newest number until the next first draw', async () => {
    serve(timed({ youHost: false }), inPause);
    await show(<MatchScreen code="RULES1" />);
    const ball = screen.getByTestId('current-ball');
    expect(ball.textContent).toBe('Round over');
    expect(ball.getAttribute('data-item')).toBeNull();
    // The ticker keeps the round's numbers but highlights none as the newest.
    expect(screen.getByTestId('draw-ticker').children.length).toBeGreaterThan(0);
    expect(screen.queryByTestId('draw-newest')).toBeNull();
    cleanup();
    // The next round started, no number drawn yet.
    serve(timed({ youHost: false, nextRoundAt: null }), {
      ...afterCut,
      events: afterCut.events.slice(0, 13),
    });
    await show(<MatchScreen code="RULES1" />);
    expect(screen.getByTestId('current-ball').textContent).toBe('Waiting for the first number');
  });
});
