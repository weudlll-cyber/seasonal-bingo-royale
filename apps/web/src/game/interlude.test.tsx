// @vitest-environment jsdom
/**
 * @file   apps/web/src/game/interlude.test.tsx
 * @module web/game
 * @brief  The interlude between royale rounds (D20): its cards, timing, motion and who sees it.
 *
 * Responsibility: which cards a pause shows (all of them at a calm pace; with a short
 *                 timed pause the most important first, never rushed; the host's pause
 *                 loops); each card's content from the server's recap; a timed pause
 *                 advancing by itself to "Next round in N s"; a host-started pause going
 *                 round until the host starts the round, Start next round staying in view;
 *                 no motion under prefers-reduced-motion; an eliminated player and a
 *                 spectator seeing it too; the Test a match showing the same recap at its
 *                 round end.
 *                 In the screen bench the card is the recording's and no timer turns it.
 * Depends on:     @testing-library/react, @sbr/contracts (types), ../bench/restingCard, ./Interlude, ./interludePlan,
 *                 ./MatchScreen, ../host/HostConsole, ../components/Playback, ../playback,
 *                 ../test/*
 * Spec:           docs/spec/01-game-design.md §7 (D14, D20), §13
 */
import type { RoundRecap } from '@sbr/contracts';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { RestingCard } from '../bench/restingCard.js';
import { Playback } from '../components/Playback.js';
import { HostConsole } from '../host/HostConsole.js';
import { playbackAt } from '../playback.js';
import { matchSummary, renderInSession, serveMatch, show } from '../test/matchFixture.js';
import { royaleFixture } from '../test/quickTestFixture.js';
import { Interlude } from './Interlude.js';
import { CALM_CARD_MS, planInterlude } from './interludePlan.js';
import { MatchScreen } from './MatchScreen.js';

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const RECAP: RoundRecap = {
  roundIndex: 0,
  top: [
    { name: 'bot-02', points: 30 },
    { name: 'owner-01', points: 10 },
    { name: 'bot-03', points: 5 },
  ],
  climber: { name: 'bot-03', from: 6, to: 2 },
  cut: {
    outCount: 9,
    out: ['p1', 'p2', 'p3', 'p4', 'p5', 'p6', 'p7', 'owner-01'],
    saved: ['bot-03', 'p8', 'bot-05'],
  },
  seasonComplete: ['bot-02', 'p9', 'bot-04'],
  fastest: { name: 'owner-01', averageMs: 640, taps: 7 },
  facts: { numbersDrawn: 12, playersLeft: 11 },
};

const motion = (reduce: boolean): void => {
  vi.stubGlobal('matchMedia', () => ({
    matches: reduce,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
};

describe('which cards a pause shows (D20)', () => {
  it('shows every card at a calm pace when the pause allows, sharing it evenly', () => {
    const plan = planInterlude(RECAP, { kind: 'wait', ms: 30_000 }, null);
    expect(plan.cards).toEqual(['top', 'climber', 'cut', 'seasons', 'facts']);
    expect(plan.cardMs).toBe(6_000);
    expect(plan.loop).toBe(false);
  });

  it('keeps the most important cards when the pause is short, never rushing them', () => {
    expect(planInterlude(RECAP, { kind: 'wait', ms: 6_000 }, null).cards).toEqual(['top']);
    const short = planInterlude(RECAP, { kind: 'wait', ms: 30_000 }, 15_000);
    expect(short.cards).toEqual(['top', 'cut', 'seasons']);
    expect(short.cardMs).toBe(CALM_CARD_MS);
  });

  it('leaves out cards without content and loops all cards while the host decides', () => {
    const bare: RoundRecap = { roundIndex: 0, facts: { numbersDrawn: 3, playersLeft: 4 } };
    expect(planInterlude(bare, { kind: 'host' }, null)).toEqual({
      cards: ['facts'],
      cardMs: CALM_CARD_MS,
      loop: true,
    });
    expect(planInterlude(RECAP, { kind: 'host' }, null).cards).toHaveLength(5);
  });
});

describe('the recap cards (D20)', () => {
  it('shows each card from the server recap, the viewer highlighted', () => {
    motion(false);
    render(<Interlude recap={RECAP} pause={{ kind: 'host' }} nextRoundAt={null} me="owner-01" />);
    const next = (): void => {
      fireEvent.click(screen.getByTestId('interlude-next'));
    };
    expect(screen.getByTestId('recap-top-1').textContent).toContain('bot-02');
    expect(screen.getByTestId('recap-top-2').hasAttribute('data-sk-viewer')).toBe(true);
    expect(screen.getByTestId('interlude-step').textContent).toBe('Card 1 of 5');
    next();
    expect(screen.getByTestId('recap-climber').textContent).toContain('up from #6 to #2');
    next();
    expect(screen.getByTestId('interlude-card-cut').textContent).toContain('9 players are out');
    expect(screen.getByTestId('recap-out').textContent).toContain('and 1 more');
    // The same list format as the other name lists (D21 step 2).
    expect(screen.getByTestId('recap-saved').textContent).toContain(
      'Saved by the Winter shield: bot-03, p8 and bot-05',
    );
    next();
    // One line for everyone who completed them.
    expect(screen.getByTestId('recap-season-complete').textContent).toContain(
      'bot-02, p9 and bot-04 collected all four seasons',
    );
    expect(screen.getByTestId('recap-fastest').textContent).toBe(
      'Fastest tapper: owner-01 — 0.6 s on average over 7 taps',
    );
    next();
    expect(screen.getByTestId('interlude-card-facts').textContent).toBe(
      '12 numbers drawn · 11 players still in',
    );
  });

  it('says the biggest climber once, in the row, in the wide form too', () => {
    motion(false);
    render(
      <Interlude recap={RECAP} pause={{ kind: 'host' }} nextRoundAt={null} me={null} compact />,
    );
    // Owner answer of 2026-12-15: no sentence that repeats the row's name and places.
    expect(screen.getAllByText(/up from #6 to #2/)).toHaveLength(1);
    expect(screen.queryAllByText(/bot-03, up from/)).toHaveLength(0);
  });
});

// One card's time after another: each card's timer starts once React has shown the card.
function passCards(count: number): void {
  for (let i = 0; i < count; i += 1) {
    act(() => {
      vi.advanceTimersByTime(CALM_CARD_MS);
    });
  }
}

describe('the interlude in the screen bench (K319)', () => {
  it('rests on the card the bench names and starts no timer; the live page turns its cards', () => {
    vi.useFakeTimers();
    motion(false);
    render(
      <RestingCard.Provider value={2}>
        <Interlude recap={RECAP} pause={{ kind: 'host' }} nextRoundAt={null} me={null} />
      </RestingCard.Provider>,
    );
    expect(screen.getByTestId('interlude-step').textContent).toBe('Card 3 of 5');
    passCards(6);
    expect(screen.getByTestId('interlude-step').textContent).toBe('Card 3 of 5');
    expect(vi.getTimerCount()).toBe(0);
    cleanup();
    render(<Interlude recap={RECAP} pause={{ kind: 'host' }} nextRoundAt={null} me={null} />);
    passCards(1);
    expect(screen.getByTestId('interlude-step').textContent).toBe('Card 2 of 5');
  });
});

describe('the interlude over the pause (D14, D20)', () => {
  it('advances by itself in a timed pause and ends with the countdown', async () => {
    vi.useFakeTimers();
    motion(false);
    const at = Date.now() + 25_000;
    serveMatch(matchSummary());
    await renderInSession(
      <Interlude recap={RECAP} pause={{ kind: 'wait', ms: 25_000 }} nextRoundAt={at} me={null} />,
    );
    expect(screen.getByTestId('interlude-countdown').textContent).toBe('Next round in 25 s');
    act(() => {
      vi.advanceTimersByTime(CALM_CARD_MS);
    });
    expect(screen.getByTestId('interlude-step').textContent).toBe('Card 2 of 5');
    passCards(10);
    expect(screen.getByTestId('interlude-step').textContent).toBe('Card 5 of 5');
    expect(screen.getByTestId('interlude-next')).toHaveProperty('disabled', true);
  });

  it('goes round while the host decides, without a countdown', () => {
    vi.useFakeTimers();
    motion(false);
    render(<Interlude recap={RECAP} pause={{ kind: 'host' }} nextRoundAt={null} me={null} />);
    passCards(5);
    expect(screen.getByTestId('interlude-step').textContent).toBe('Card 1 of 5');
    expect(screen.queryByTestId('interlude-countdown')).toBeNull();
  });

  it('takes in a recap that grew after it appeared (the cut came in a later fetch)', () => {
    motion(false);
    const { cut: _cut, ...beforeCut } = RECAP;
    const { rerender } = render(
      <Interlude recap={beforeCut} pause={{ kind: 'host' }} nextRoundAt={null} me={null} />,
    );
    expect(screen.getByTestId('interlude-step').textContent).toBe('Card 1 of 4');
    rerender(<Interlude recap={RECAP} pause={{ kind: 'host' }} nextRoundAt={null} me={null} />);
    expect(screen.getByTestId('interlude-step').textContent).toBe('Card 1 of 5');
  });

  // A fade from nothing left the box empty under its title for its first moments (played match of
  // 2026-12-14, the final's end).
  it('shows a card at once, in both forms', () => {
    motion(false);
    for (const compact of [false, true]) {
      render(
        <Interlude
          recap={RECAP}
          pause={{ kind: 'host' }}
          nextRoundAt={null}
          me={null}
          compact={compact}
        />,
      );
      expect(screen.getByTestId('interlude-card-top').className).not.toContain('sbr-anim-fade');
      cleanup();
    }
  });
});

// Owner decision of 2027-01-01: under reduced motion nothing turns by itself; the buttons page.
describe('the interlude under reduced motion', () => {
  it('does not turn its cards by itself; the buttons page them', () => {
    vi.useFakeTimers();
    motion(true);
    render(<Interlude recap={RECAP} pause={{ kind: 'host' }} nextRoundAt={null} me={null} />);
    passCards(10);
    expect(screen.getByTestId('interlude-step').textContent).toBe('Card 1 of 5');
    expect(vi.getTimerCount()).toBe(0);
    fireEvent.click(screen.getByTestId('interlude-next'));
    expect(screen.getByTestId('interlude-step').textContent).toBe('Card 2 of 5');
    fireEvent.click(screen.getByTestId('interlude-prev'));
    expect(screen.getByTestId('interlude-step').textContent).toBe('Card 1 of 5');
  });
});

// The fixture's royale paused after its first round: owner-01 is out in the cut.
function servePause(spectator: boolean, waitingForHost = false): void {
  const view = royaleFixture();
  const paused = {
    ...view,
    events: view.events.slice(0, 11),
    recaps: [RECAP],
    ...(spectator
      ? { ownerAccountIds: [], players: view.players.map((p) => ({ ...p, isOwner: false })) }
      : {}),
  };
  serveMatch(
    matchSummary({
      status: 'running',
      youHost: waitingForHost,
      waitingForHost,
      ...(waitingForHost
        ? { settings: { ...matchSummary().settings, roundPause: { kind: 'host' } } }
        : {}),
    }),
    paused,
  );
}

describe('who sees the interlude (D20)', () => {
  it('an eliminated player and a spectator see the recap', async () => {
    motion(false);
    servePause(false);
    await show(<MatchScreen code="MATCH1" />);
    expect(screen.getByTestId('cut-screen').textContent).toContain("You're out in cut 1");
    expect(screen.getByTestId('interlude')).toBeTruthy();
    cleanup();
    servePause(true);
    await show(<MatchScreen code="MATCH1" />);
    expect(screen.getByTestId('spectating')).toBeTruthy();
    expect(screen.getByTestId('interlude')).toBeTruthy();
  });

  it('the host sees it below Start next round, which stays in view', async () => {
    motion(false);
    servePause(true, true);
    await show(<HostConsole code="MATCH1" />);
    expect(screen.getByTestId('host-next-round')).toBeTruthy();
    expect(screen.getByTestId('interlude')).toBeTruthy();
  });
});

describe('the Test a match round end (D20)', () => {
  it('shows the same recap after the cut, and none before the round ends', () => {
    motion(false);
    const result = { ...royaleFixture(), recaps: [RECAP] };
    render(<Playback result={result} view={playbackAt(result, 11)} />);
    expect(screen.getByTestId('interlude')).toBeTruthy();
    expect(screen.getByTestId('recap-top-2').hasAttribute('data-sk-viewer')).toBe(true);
    cleanup();
    render(<Playback result={result} view={playbackAt(result, 6)} />);
    expect(screen.queryByTestId('interlude')).toBeNull();
  });
});

describe('a pause as it arrives on screen', () => {
  it('keeps both cards when the next start arrives a fetch later', () => {
    const pause = { kind: 'wait', ms: 2 * CALM_CARD_MS } as const;
    expect(planInterlude(RECAP, pause, null).cards).toHaveLength(2);
    expect(planInterlude(RECAP, pause, 2 * CALM_CARD_MS - 600).cards).toHaveLength(2);
  });

  it('offers no step and no count for a single card', () => {
    const recap = { roundIndex: RECAP.roundIndex, facts: RECAP.facts };
    render(<Interlude recap={recap} pause={{ kind: 'host' }} nextRoundAt={null} me={null} />);
    expect(screen.queryByTestId('interlude-next')).toBeNull();
    expect(screen.queryByTestId('interlude-step')).toBeNull();
  });
});
