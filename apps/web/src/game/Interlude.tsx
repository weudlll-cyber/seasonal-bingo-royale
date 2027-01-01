/**
 * @file   apps/web/src/game/Interlude.tsx
 * @module web/game
 * @brief  The interlude between royale rounds: the recap of the round just played as a card sequence (D20).
 *
 * Responsibility: during the pause after a royale round, for players, eliminated players,
 *                 spectators and the host: the server's recap as 3–5 cards (./interludePlan
 *                 chooses them and their time) that advance by themselves and can be stepped
 *                 with Previous and Next (none where there is one card); a timed pause ends with "Next round in N s", a pause
 *                 the host ends loops the cards until the next round starts. The cut screen
 *                 (D15) stays above it. In the wide form (owner decision of 2026-11-28) a
 *                 card's head line is its title, the cut's count leads its card, the biggest
 *                 climber has no sentence beside its row (owner answer of 2026-12-15), the
 *                 step shows as dots under the card, a card is as high as its own lines (owner
 *                 answer of 2026-12-15), and the countdown is the screen's head row's. A card shows at
 *                 once, with no entrance motion: a fade from nothing left the box empty under
 *                 its title for its first moments (played match of 2026-12-14). Fun only: it
 *                 shows what the server sent and changes nothing.
 *                 Under reduced motion the cards do not turn by themselves; Previous and Next page
 *                 them. The recap is the kit's `Panel`, named "Round recap" (its heading is the card's title).
 *                 The card on show is offered to the played match's recorder and, in the screen bench, given by the
 *                 recording with no timer; the live page's cards turn as they always did.
 * Depends on:     react, @sbr/contracts (types), @seasonal/kit/react (Panel), ../useReducedMotion, ../bench/restingCard, ../bench/shown, ../playback (types),
 *                 ../shell/session (useScreens, the card time), ./interludePlan, ./InterludeCards, ./labels,
 *                 ./liveTypes (RoundPause),
 *                 ./interlude.css
 * Used by:        ./ArenaNotice, ./WideArena, ../host/HostConsole, ../host/WideConsole, ../components/Playback (Test a match)
 * Spec:           docs/spec/01-game-design.md §7 (D14, D20), §13
 */
import type { RoundRecap } from '@sbr/contracts';
import { Panel } from '@seasonal/kit/react';
import { useContext, useEffect, useMemo, useState, type ReactElement } from 'react';

import { RestingCard } from '../bench/restingCard.js';
import { useShownState } from '../bench/shown.js';
import type { PlaybackView } from '../playback.js';
import { planInterlude, type InterludePlan } from './interludePlan.js';
import type { RoundPause } from './liveTypes.js';
import { RecapCardBody } from './InterludeCards.js';
import { cutOutLine, nextRoundLine, RECAP_TITLE, recapStep, type RecapCard } from './labels.js';
import './interlude.css';
import { useReducedMotion } from '../useReducedMotion.js';
import { useClockOffset, useScreens, useServerCountdown } from '../shell/session.js';

// The recap of the round just played while the screen is in the pause after it (D20): a
// live match sends it only then, the Test a match sends every round's.
export function currentRecap(
  recaps: readonly RoundRecap[] | undefined,
  view: PlaybackView,
): RoundRecap | null {
  if (!view.roundOver || view.finished) return null;
  return recaps?.find((r) => r.roundIndex === view.currentRound) ?? null;
}

interface InterludeProps {
  readonly recap: RoundRecap;
  readonly pause: RoundPause;
  // When the next round starts (timed pause); null when the host starts it.
  readonly nextRoundAt: number | null;
  readonly me: string | null;
  // The wide screens' form (./WideArena, ../host/WideConsole).
  readonly compact?: boolean;
}

// Mount it with `key={recap.roundIndex}`: a new round's recap starts at its first card.
export function Interlude(props: InterludeProps): ReactElement {
  const { recap, pause, nextRoundAt, me, compact = false } = props;
  // The time left counts from when the interlude appeared; the cards follow the recap, which
  // can grow while it is on screen (the cut may come in a later fetch than the round's end).
  const [shownAt] = useState(() => Date.now());
  // The next round's start is the server's time: read it on the server's clock.
  const offset = useClockOffset() ?? 0;
  const sig = JSON.stringify([recap, pause]);
  const cardMs = useScreens().recapCardMs;
  const plan = useMemo<InterludePlan>(
    () => {
      const left = nextRoundAt === null ? null : nextRoundAt - shownAt - offset;
      return planInterlude(recap, pause, left, cardMs);
    },
    // `sig` stands for recap and pause: new objects come with every fetch, the same content not.
    [sig, nextRoundAt, shownAt, offset, cardMs],
  );
  const [step, move] = useCardSequence(plan);
  const index = Math.min(step, plan.cards.length - 1);
  // The card on show goes into the played match's recording (../bench/shown), so the bench draws the same one.
  useShownState('recapCard', index);
  const card = plan.cards[index] ?? 'facts';
  // One card has nothing to step to: no buttons, no dots, no "Card 1 of 1".
  const several = plan.cards.length > 1;
  const steps = several ? <StepButtons plan={plan} index={index} move={move} /> : null;
  if (compact) {
    return <CompactRecap recap={recap} me={me} plan={plan} index={index} steps={steps} />;
  }
  return (
    // Named "Round recap" whatever the card (the heading is the card's title, which changes).
    <Panel
      title={RECAP_TITLE[card]}
      level={3}
      titleLook="plain"
      look="plain"
      scroll={false}
      className="interlude"
      data-testid="interlude"
      aria-label="Round recap"
      aria-live="polite"
      aside={
        several ? (
          <span className="sbr-muted" data-testid="interlude-step">
            {recapStep(index, plan.cards.length)}
          </span>
        ) : undefined
      }
    >
      <div key={card} className="interlude-card" data-testid={`interlude-card-${card}`}>
        <RecapCardBody card={card} recap={recap} me={me} />
      </div>
      <nav className="sbr-row interlude-nav" aria-label="Recap cards">
        {steps}
        {pause.kind === 'wait' ? <NextRound at={nextRoundAt} /> : null}
      </nav>
    </Panel>
  );
}

interface CompactProps {
  readonly recap: RoundRecap;
  readonly me: string | null;
  readonly plan: InterludePlan;
  readonly index: number;
  // Previous and Next; none for a single card.
  readonly steps: ReactElement | null;
}

// Only the current card stands in the layout (the others stay for the screen reader's count), so
// the box is as high as that card's own lines.
function CompactRecap({ recap, me, plan, index, steps }: CompactProps): ReactElement {
  const card = plan.cards[index] ?? 'facts';
  return (
    // The head is the title alone, one line whatever the card (the longest title next to the
    // buttons wrapped in the narrow column); the cut's count stands in the card itself, so the
    // box is as high as the current card, lead included (owner decision of 2026-12-10:
    // nothing is cut, nothing scrolls; owner answer of 2026-12-15: no fixed height).
    <Panel
      title={RECAP_TITLE[card]}
      level={3}
      titleLook="plain"
      look="plain"
      scroll={false}
      className="interlude interlude--compact"
      data-testid="interlude"
      aria-label="Round recap"
    >
      <div className="interlude-cards" aria-live="polite">
        {plan.cards.map((each, i) => {
          const lead = recapLead(each, recap);
          return (
            <div
              key={each}
              className="interlude-card"
              data-testid={i === index ? `interlude-card-${each}` : undefined}
              data-current={i === index}
              aria-hidden={i === index ? undefined : true}
            >
              {lead === null ? null : <p className="interlude-lead">{lead}</p>}
              <RecapCardBody card={each} recap={recap} me={me} compact />
            </div>
          );
        })}
      </div>
      {steps === null ? null : (
        <div className="interlude-foot">
          <p className="interlude-dots" data-testid="interlude-step">
            <span className="sk-visually-hidden">{recapStep(index, plan.cards.length)}</span>
            {plan.cards.map((each, i) => (
              <span
                key={each}
                aria-hidden="true"
                className={i === index ? 'is-current' : undefined}
              />
            ))}
          </p>
          <nav className="interlude-nav" aria-label="Recap cards">
            {steps}
          </nav>
        </div>
      )}
    </Panel>
  );
}

// What a card says before its body: the cut's count. The climber's card has none: its row
// already gives the name and the places (owner answer of 2026-12-15).
function recapLead(card: RecapCard, recap: RoundRecap): string | null {
  if (card === 'cut' && recap.cut !== undefined && recap.cut.outCount > 0) {
    return cutOutLine(recap.cut.outCount);
  }
  return null;
}

// Previous and Next; a pause the host ends goes round.
function StepButtons({
  plan,
  index,
  move,
}: {
  readonly plan: InterludePlan;
  readonly index: number;
  readonly move: (by: number) => void;
}): ReactElement {
  return (
    <>
      <StepButton
        label="Previous"
        testId="interlude-prev"
        disabled={!plan.loop && index === 0}
        onStep={() => {
          move(-1);
        }}
      />
      <StepButton
        label="Next"
        testId="interlude-next"
        disabled={!plan.loop && index === plan.cards.length - 1}
        onStep={() => {
          move(1);
        }}
      />
    </>
  );
}

// The card on screen; it advances by itself after the plan's card time (stopping at the
// last card, or going round when the host starts the next round). A step by hand starts
// the card's time again. Under reduced motion the cards do not turn by themselves: the buttons
// page them (owner decision of 2027-01-01).
// The screen bench draws a recording at rest: the card it names, no timer (../bench/restingCard).
function useCardSequence(plan: InterludePlan): [number, (by: number) => void] {
  const resting = useContext(RestingCard);
  const reduced = useReducedMotion();
  const [index, setIndex] = useState(0);
  const count = plan.cards.length;
  const move = (i: number, by: number): number =>
    plan.loop ? (i + by + count) % count : Math.min(count - 1, Math.max(0, i + by));
  useEffect(() => {
    if (resting !== null || reduced || (!plan.loop && index >= count - 1)) return undefined;
    const timer = window.setTimeout(() => {
      setIndex((i) => (plan.loop ? (i + 1) % count : i + 1));
    }, plan.cardMs);
    return () => {
      window.clearTimeout(timer);
    };
  }, [index, plan, count, resting, reduced]);
  return [
    resting ?? index,
    (by) => {
      setIndex((i) => move(i, by));
    },
  ];
}

interface StepButtonProps {
  readonly label: string;
  readonly testId: string;
  readonly disabled: boolean;
  readonly onStep: () => void;
}

function StepButton({ label, testId, disabled, onStep }: StepButtonProps): ReactElement {
  return (
    <button
      type="button"
      className="sk-btn"
      data-testid={testId}
      disabled={disabled}
      onClick={onStep}
    >
      {label}
    </button>
  );
}

// The existing countdown to the next round, at the end of a timed pause.
function NextRound({ at }: { readonly at: number | null }): ReactElement | null {
  const left = useServerCountdown(at);
  if (left === null || left === 0) return null;
  return (
    <span className="interlude-countdown" data-testid="interlude-countdown">
      {nextRoundLine(left)}
    </span>
  );
}
