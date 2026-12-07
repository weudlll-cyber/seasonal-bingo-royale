/**
 * @file   apps/web/src/game/ArenaBall.tsx
 * @module web/game
 * @brief  The arena's ball: the machine with the current ball at the end of its tube.
 *
 * Responsibility: joins ./BallMachine and ./CurrentBall for a player's or spectator's screen
 *                 and the host console. On a wide page (`beside`) the ball stands in the free
 *                 room right of the drawing, as large as that room allows (owner decision of
 *                 2026-12-06), with `under` below it there ("Last numbers"). The draw animation's length comes from ./drawTiming; whether a
 *                 draw plays it from ./useDrawArrival; the gap to the next timed draw tells the
 *                 machine when to wind its drum up (./BallMachine). The ball
 *                 has its number and the screen reader hears it at the moment the draw arrives,
 *                 whatever the animation does; the speed-window bar shows when the ball has
 *                 landed (`arriveMs`, owner decision of 2026-12-07) and ends with the window.
 * Depends on:     react, ../useReducedMotion, ./BallMachine, ./CurrentBall, ./drawTiming,
 *                 ./liveTypes (type), ./useDrawArrival
 * Used by:        ./WideBall, ./MatchScreen
 * Spec:           docs/spec/01-game-design.md §13
 */
import type { CSSProperties, ReactElement, ReactNode } from 'react';

import { useReducedMotion } from '../useReducedMotion.js';
import { BallMachine } from './BallMachine.js';
import { CurrentBall } from './CurrentBall.js';
import { drawAnimationMs, shortestGapMs } from './drawTiming.js';
import type { MatchSummary } from './liveTypes.js';
import { useDrawArrival } from './useDrawArrival.js';

interface ArenaBallProps {
  readonly match: Pick<MatchSummary, 'settings' | 'mode'>;
  readonly draws: readonly number[];
  readonly speedWindowMs: number;
  readonly showWindow: boolean;
  readonly roundOver: boolean;
  readonly finished: boolean;
  // A wide page: the ball flies out of the tube to the free room beside the drawing (./ballMachine.css).
  readonly beside?: boolean;
  // What stands under the ball in that room ("Last numbers", ./WideBall).
  readonly under?: ReactNode;
}

export function ArenaBall(props: ArenaBallProps): ReactElement {
  const { match, draws, speedWindowMs, showWindow, roundOver, finished, beside = false } = props;
  const reduced = useReducedMotion();
  const gapMs = shortestGapMs(match.settings, match.mode);
  const ms = drawAnimationMs(gapMs);
  const playing = !roundOver && !finished;
  // Neither a pause nor the end plays a draw: the ball stands at its final state.
  const animate = useDrawArrival(draws.length, ms, !reduced && playing);
  const ball = (
    <div className="arena-machine-ball">
      <CurrentBall
        draws={draws}
        speedWindowMs={speedWindowMs}
        showWindow={showWindow}
        roundOver={roundOver}
        finished={finished}
        arrive={animate}
        arriveMs={ms}
      />
    </div>
  );
  return (
    <div
      className={`arena-machine${beside ? ' arena-machine--beside' : ''}`}
      style={{ '--draw-ms': `${String(ms)}ms` } as CSSProperties}
      data-animating={animate ? 'true' : undefined}
    >
      <BallMachine
        item={draws.at(-1)}
        count={draws.length}
        animate={animate}
        urgentMs={showWindow && playing ? speedWindowMs : null}
        // The drum winds up before the next timed draw; none comes after a round or the match.
        gapMs={playing ? gapMs : null}
      />
      {beside ? (
        <div className="arena-machine-slot">
          {ball}
          {props.under}
        </div>
      ) : (
        ball
      )}
    </div>
  );
}
