// @vitest-environment jsdom
/**
 * @file   apps/web/src/game/liveGame.test.tsx
 * @module web/game
 * @brief  Live match pieces: window state, rule wording, card refusals, Draw next guard.
 *
 * Responsibility: the latest draw's window is open until its speedWindowClosed; the rules
 *                 read in the Test a match's words, never "auto" alone; the player's card
 *                 refuses undrawn numbers and taps after the round end without asking the
 *                 server, and sends a tap on a drawn number as a `mark` intent, once while it is on
 *                 the way, and a refusal of a cell the card shows marked says so; Draw next is
 *                 disabled right after a press until the new draw has arrived.
 * Depends on:     @testing-library/react, ./LiveCard, ./labels, ../host/HostDrawControls,
 *                 ./useLiveMatch, ../playback, ../test/quickTestFixture, ../types
 * Spec:           docs/spec/01-game-design.md §5, §6; docs/spec/06-realtime-architecture.md §4.1
 */
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { HostDrawControls, windowOpen } from '../host/HostDrawControls.js';
import type { PlaybackView } from '../playback.js';
import { numberCard, royaleFixture } from '../test/quickTestFixture.js';
import type { DomainEventLike } from '../types.js';
import { drawLine, missedLine } from './labels.js';
import { LiveCard } from './LiveCard.js';
import type { LiveState, MatchSummary } from './useLiveMatch.js';

type Answer = { ok: true } | { ok: false; code: string };
const sent: { t: string; data: unknown }[] = [];
// The server's answer to the next intent (a test may hold it back).
let reply: () => Promise<Answer> = () => Promise.resolve({ ok: true });
vi.mock('./socket.js', () => ({
  intent: (t: string, data: unknown) => {
    sent.push({ t, data });
    return reply();
  },
}));

afterEach(() => {
  cleanup();
  sent.length = 0;
  reply = () => Promise.resolve({ ok: true });
});

const ev = (type: string): DomainEventLike => ({ type }) as unknown as DomainEventLike;

describe('window state and wording', () => {
  it('keeps the latest draw window open until it closes', () => {
    expect(windowOpen([ev('roundStarted'), ev('drawMade')])).toBe(true);
    expect(windowOpen([ev('drawMade'), ev('cellMarked'), ev('speedWindowClosed')])).toBe(false);
    expect(windowOpen([ev('drawMade'), ev('speedWindowClosed'), ev('roundStarted')])).toBe(false);
  });

  it('describes draws and missed numbers without the word auto', () => {
    const settings: MatchSummary['settings'] = {
      markingMode: 'manual',
      missedNumbers: { kind: 'autoMarkAfter', delayMs: 3000 },
      drawMode: 'auto',
      drawIntervalMs: 5000,
      roundPause: { kind: 'wait', ms: 6000 },
      startRule: { kind: 'host' },
      quietHours: null,
      timeZone: 'UTC',
    };
    expect(drawLine(settings)).toBe('Draws: timed (every 5 seconds)');
    expect(missedLine(settings)).toBe('Missed numbers: marked for you after 3 seconds');
    expect(drawLine({ ...settings, drawMode: 'host' })).toBe('Draws: host presses Draw next');
    expect(missedLine({ ...settings, missedNumbers: { kind: 'noAutoMark' } })).toBe(
      'Missed numbers: left open (tap later without bonus)',
    );
  });
});

const props = {
  code: 'ABC',
  cardIndex: 0,
  card: numberCard(0), // numbers 1..24 around the free centre
  marks: [],
  draws: [5],
  roundOver: false,
  canTap: true,
};

describe('the live card', () => {
  it('refuses an undrawn number and a tap after the round end without asking the server', () => {
    const { rerender } = render(<LiveCard {...props} />);
    fireEvent.click(screen.getByTestId('owner-cell-0')); // number 1, not drawn
    expect(screen.getByTestId('card-feedback').textContent).toBe('Not drawn yet — refused');
    rerender(<LiveCard {...props} roundOver />);
    fireEvent.click(screen.getByTestId('owner-cell-4')); // number 5, drawn
    expect(screen.getByTestId('card-feedback').textContent).toBe('Round over — no more taps');
    expect(sent).toEqual([]);
  });

  // A pause keeps the card in sight: its first line no longer asks for a tap it would refuse.
  it('says the round is over instead of asking for a tap', () => {
    render(<LiveCard {...props} roundOver />);
    expect(screen.getByTestId('card-feedback').textContent).toBe('Round over — no more taps');
    expect(screen.getByTestId('card-feedback').hasAttribute('data-hint')).toBe(true);
  });

  it('marks the first line as the hint, so a very low phone can leave it out of sight', () => {
    render(<LiveCard {...props} />);
    // The hint stays for a screen reader; an answer to a tap is never marked as the hint.
    expect(screen.getByTestId('card-feedback').hasAttribute('data-hint')).toBe(true);
    fireEvent.click(screen.getByTestId('owner-cell-0'));
    expect(screen.getByTestId('card-feedback').hasAttribute('data-hint')).toBe(false);
  });

  it('sends a tap on a drawn number as a mark intent', () => {
    render(<LiveCard {...props} />);
    fireEvent.click(screen.getByTestId('owner-cell-4'));
    expect(sent).toEqual([{ t: 'mark', data: { code: 'ABC', cardIndex: 0, cell: 4 } }]);
  });
});

describe('a tap on the way', () => {
  // Owner finding of 2026-12-07: "Not marked O 68: the tap was not accepted." while 68 showed its
  // check. A held Space key (or a double tap) sent the cell twice; the server marked the first
  // and refused the second, whose answer overwrote "Marked".
  it('sends a cell once while its tap is on the way', () => {
    reply = () => new Promise<Answer>(() => undefined);
    render(<LiveCard {...props} />);
    fireEvent.click(screen.getByTestId('owner-cell-4'));
    fireEvent.click(screen.getByTestId('owner-cell-4'));
    fireEvent.keyDown(screen.getByTestId('owner-cell-4'), { key: ' ' });
    expect(sent).toHaveLength(1);
  });

  it('says a refused tap was already marked when the card shows the mark', async () => {
    let answer: (a: Answer) => void = () => undefined;
    reply = () => new Promise<Answer>((resolve) => (answer = resolve));
    const { rerender } = render(<LiveCard {...props} />);
    fireEvent.click(screen.getByTestId('owner-cell-4'));
    // The missed-number rule marked it first; then the server refuses the tap.
    const marks = Array.from({ length: 25 }, (_, i) => i === 4);
    rerender(<LiveCard {...props} marks={marks} />);
    answer({ ok: false, code: 'MARK_REJECTED' });
    await screen.findByText('B 5 is already marked');
  });

  it('still names a real refusal in plain words', async () => {
    reply = () => Promise.resolve({ ok: false, code: 'MARK_REJECTED' });
    render(<LiveCard {...props} />);
    fireEvent.click(screen.getByTestId('owner-cell-4'));
    await screen.findByText('Not marked B 5: the tap was not accepted.');
  });
});

describe('Draw next', () => {
  it('is disabled right after a press until the new draw has arrived', () => {
    const view = royaleFixture();
    const events = [ev('roundStarted'), ev('drawMade'), ev('speedWindowClosed')];
    const live = {
      match: { code: 'ABC', settings: { drawMode: 'host', drawIntervalMs: 5000 } },
      view: { ...view, events },
    } as unknown as LiveState;
    const pv = { roundOver: false, finished: false } as PlaybackView;
    const { rerender } = render(<HostDrawControls live={live} view={pv} />);
    const button = screen.getByTestId('host-draw-next');
    expect(button).toHaveProperty('disabled', false);
    fireEvent.click(button);
    expect(sent.map((s) => s.t)).toEqual(['draw.next']);
    expect(screen.getByTestId('host-draw-next')).toHaveProperty('disabled', true);
    const later = {
      ...live,
      view: { ...live.view, events: [...events, ev('drawMade'), ev('speedWindowClosed')] },
    };
    rerender(<HostDrawControls live={later} view={pv} />);
    expect(screen.getByTestId('host-draw-next')).toHaveProperty('disabled', false);
  });
});
