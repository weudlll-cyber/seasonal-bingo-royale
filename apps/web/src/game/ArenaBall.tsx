/**
 * @file   apps/web/src/game/ArenaBall.tsx
 * @module web/game
 * @brief  The arena's ball: the machine with the current ball at the end of its tube.
 *
 * Responsibility: joins ./BallMachine and ./CurrentBall for a player's or spectator's screen.
 *                 On a wide page (`beside`) the ball stands in the free room right of the
 *                 drawing, as large as that room allows (owner decision of 2026-12-06), with
 *                 `under` below it there ("Last numbers"). How the newest draw arrives comes
 *                 from the screen (./useLanding): whether the machine plays it, how long until
 *                 the ball lands (the speed-window bar waits that long, then runs the whole
 *                 window, 01 §6, owner decision of 2026-12-07; a number that was already there
 *                 when the screen first had the match has no bar, 2026-12-15) and whether it has landed (the
 *                 screen reader hears the number then). The gap to the next timed draw tells
 *                 the machine when to wind its drum up (./BallMachine). The flight and the bar
 *                 count from when the draw reached the page (./useStartedAt, 2026-12-08).
 * Depends on:     react, @sbr/contracts, ./BallMachine, ./CurrentBall, ./liveTypes (type),
 *                 ./useLanding (type), ./useStartedAt
 * Used by:        ./WideBall, ./MatchScreen
 * Spec:           docs/spec/01-game-design.md §6, §13
 */
import { shortestGapMs } from '@sbr/contracts';
import { useRef, type CSSProperties, type ReactElement, type ReactNode } from 'react';

import { BallMachine } from './BallMachine.js';
import { CurrentBall } from './CurrentBall.js';
import type { MatchSummary } from './liveTypes.js';
import type { BallFeed } from './useLanding.js';
import { useStartedAt } from './useStartedAt.js';

interface ArenaBallProps {
  readonly match: Pick<MatchSummary, 'settings' | 'mode'>;
  // The round's draws, the newest one even while it is on its way, and how it arrives.
  readonly ball: BallFeed;
  readonly speedWindowMs: number;
  readonly showWindow: boolean;
  readonly roundOver: boolean;
  readonly finished: boolean;
  // A wide page: the ball flies out of the tube to the free room beside the drawing (./ballMachine.css).
  readonly beside?: boolean;
  // What stands under the ball in that room ("Last numbers", ./WideBall).
  readonly under?: ReactNode;
}

const machineClass = (beside: boolean): string =>
  beside ? 'arena-machine arena-machine--beside' : 'arena-machine';

// Marked while the ball flies, for the played match's frame sequences (kit K171).
const flightMark = (animate: boolean, landed: boolean): '' | undefined =>
  animate && !landed ? '' : undefined;

// Whether the newest draw has a speed window to show: a number that was already there (a reload,
// a late join) has none, the server's may be over (owner answer of 2026-12-15). The bar and the
// drum's urgency follow the same answer.
const windowOf = (showWindow: boolean, arrival: BallFeed['arrival']): boolean =>
  showWindow && !arrival.known;

export function ArenaBall(props: ArenaBallProps): ReactElement {
  const { match, ball, speedWindowMs, showWindow, roundOver, finished, beside = false } = props;
  const { arrival, draws } = ball;
  const playing = !roundOver && !finished;
  const windowShown = windowOf(showWindow, arrival);
  // Neither a pause nor the end plays a draw: the ball stands at its final state.
  const animate = arrival.animate && playing;
  // The machine's flight counts from the draw's arrival, as the ball and its bar do.
  const startAt = arrival.fresh ? arrival.at : undefined;
  const root = useRef<HTMLDivElement>(null);
  useStartedAt(root, `${String(draws.length)}-${String(draws.at(-1))}`, startAt);
  const current = (
    <div className="arena-machine-ball" data-sk-motion={flightMark(animate, arrival.landed)}>
      <CurrentBall
        draws={draws}
        speedWindowMs={speedWindowMs}
        showWindow={windowShown}
        roundOver={roundOver}
        finished={finished}
        arrive={animate}
        waitMs={arrival.fresh ? arrival.ms : 0}
        landed={arrival.landed}
        startAt={startAt}
        lateMs={arrival.lateMs}
        afterFit={beside}
      />
    </div>
  );
  return (
    <div
      ref={root}
      className={machineClass(beside)}
      style={{ '--draw-ms': `${String(arrival.ms)}ms` } as CSSProperties}
      data-animating={animate ? 'true' : undefined}
    >
      <BallMachine
        item={draws.at(-1)}
        count={draws.length}
        // Beside the drawing the real ball makes the whole roll (./ballFlight.css): no small one.
        animate={animate && !beside}
        // The window closes its length after the landing; the next draw follows that close.
        urgentMs={windowShown && playing ? arrival.ms + speedWindowMs : null}
        // The drum winds up before the next timed draw; none comes after a round or the match.
        gapMs={playing ? shortestGapMs(match.settings, match.mode) : null}
        // Beside the drawing is the wide, fitted screen; the phone's stacked arena has no fit.
        afterFit={beside}
      />
      {beside ? (
        <div className="arena-machine-slot">
          {current}
          {props.under}
        </div>
      ) : (
        current
      )}
    </div>
  );
}
