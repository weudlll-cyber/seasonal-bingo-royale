/**
 * @file   apps/web/src/game/LiveCard.tsx
 * @module web/game
 * @brief  The player's own card in a live match: the server's marks, taps sent as intents.
 *
 * Responsibility: render the card with the Test a match's TapGrid (B I N G O header, sorted
 *                 columns, season cells, "G 52" names, keyboard taps). The marks shown are
 *                 the server's; a tap on a drawn number goes to the gateway as a `mark`
 *                 intent and the answer becomes the feedback line ("Marked G 52", or why not
 *                 in plain words). A cell is sent once while its tap is on the way (a held key
 *                 or a double tap); a refusal of a cell the card shows marked by then says "G 52
 *                 is already marked" (owner finding of 2026-12-07). Before the first tap the
 *                 line is the hint, marked so that a very low phone can leave it out of sight.
 *                 Taps on undrawn numbers and after the round end are answered here
 *                 without a round trip (the server would refuse them too, 01 §6).
 * Depends on:     react, ../components/OwnerCard (TapGrid), ./socket, ../types, ./labels
 * Used by:        ./ArenaCards
 * Spec:           docs/spec/01-game-design.md §4, §6, §13; docs/spec/06-realtime-architecture.md §4.1
 */
import { useRef, useState, type ReactElement } from 'react';

import { TapGrid } from '../components/OwnerCard.js';
import { ballLabel, type Card } from '../types.js';
import { problemText } from './labels.js';
import { intent } from './socket.js';

interface LiveCardProps {
  readonly code: string;
  readonly cardIndex: number;
  readonly card: Card;
  readonly marks: readonly boolean[];
  readonly draws: readonly number[];
  readonly roundOver: boolean;
  readonly canTap: boolean;
  // The cells one number from a pattern of this round (the server says which).
  readonly toGo?: readonly number[];
}

// The line under the card before the first tap.
const HINT = 'Tap a drawn number on your card.';
const OVER = 'Round over — no more taps';

// The answer to a tap, naming the number ("Marked G 52"); a refusal in plain words, except where
// the card already shows the mark (the missed-number rule marked it first): then it says so.
function answerText(
  answer: Awaited<ReturnType<typeof intent>>,
  label: string,
  markedNow: boolean,
): string {
  if (answer.ok) return `Marked ${label}`;
  if (markedNow) return `${label} is already marked`;
  return `Not marked ${label}: ${problemText(answer.code)}`;
}

export function LiveCard(props: LiveCardProps): ReactElement {
  const { code, cardIndex, card, marks, draws, roundOver, canTap, toGo = [] } = props;
  const [feedback, setFeedback] = useState(HINT);
  const [lastTapped, setLastTapped] = useState<number | null>(null);
  // The cells whose tap is on the way: a held key or a double tap sends a cell once.
  const pending = useRef(new Set<number>());
  // The newest marks, for an answer that arrives after the card has changed.
  const latest = useRef(marks);
  latest.current = marks;
  const tap = (cell: number): void => {
    const c = card.cells[cell];
    if (!canTap || c === undefined || c.kind === 'free' || marks[cell] === true) return;
    if (roundOver) {
      setFeedback(OVER);
      return;
    }
    if (!draws.includes(c.value)) {
      setFeedback('Not drawn yet — refused');
      return;
    }
    if (pending.current.has(cell)) return;
    pending.current.add(cell);
    setLastTapped(cell);
    void intent('mark', { code, cardIndex, cell }).then((answer) => {
      pending.current.delete(cell);
      setFeedback(answerText(answer, ballLabel(c.value), latest.current[cell] === true));
    });
  };
  return (
    <section className="live-card" aria-label={`Your card ${String(cardIndex + 1)}`}>
      <TapGrid
        card={card}
        marks={marks}
        lastTapped={lastTapped}
        onTap={tap}
        drawn={draws}
        toGo={toGo}
      />
      {canTap ? (
        <p
          className="live-card-feedback"
          role="status"
          data-testid="card-feedback"
          // A very low phone shows no hint, only the answers to taps (./liveCard.css).
          data-hint={feedback === HINT ? '' : undefined}
        >
          {/* In a pause the hint would ask for a tap the card refuses. */}
          {roundOver && feedback === HINT ? OVER : feedback}
        </p>
      ) : null}
    </section>
  );
}
