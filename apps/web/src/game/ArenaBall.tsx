/**
 * @file   apps/web/src/game/ArenaBall.tsx
 * @module web/game
 * @brief  The arena's ball: the machine with the current ball at the end of its tube.
 *
 * Responsibility: joins ./BallMachine and ./CurrentBall for a player's or spectator's screen
 *                 (the host console keeps the plain ball). The draw animation's length comes
 *                 from ./drawTiming; whether a draw plays it from ./useDrawArrival. The ball
 *                 shows its number, the speed-window bar starts and the screen reader hears it
 *                 at the moment the draw arrives, whatever the animation does.
 * Depends on:     react, ../useReducedMotion, ./BallMachine, ./CurrentBall, ./drawTiming,
 *                 ./liveTypes (type), ./useDrawArrival
 * Used by:        ./WideBall, ./MatchScreen
 * Spec:           docs/spec/01-game-design.md §13
 */
import type { CSSProperties, ReactElement } from 'react';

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
}

export function ArenaBall(props: ArenaBallProps): ReactElement {
  const { match, draws, speedWindowMs, showWindow, roundOver, finished } = props;
  const reduced = useReducedMotion();
  const ms = drawAnimationMs(shortestGapMs(match.settings, match.mode));
  // Neither a pause nor the end plays a draw: the ball stands at its final state.
  const animate = useDrawArrival(draws.length, ms, !reduced && !roundOver && !finished);
  return (
    <div
      className="arena-machine"
      style={{ '--draw-ms': `${String(ms)}ms` } as CSSProperties}
      data-animating={animate ? 'true' : undefined}
    >
      <BallMachine
        item={draws.at(-1)}
        count={draws.length}
        animate={animate}
        urgentMs={showWindow && !roundOver && !finished ? speedWindowMs : null}
      />
      <div className="arena-machine-ball">
        <CurrentBall
          draws={draws}
          speedWindowMs={speedWindowMs}
          showWindow={showWindow}
          roundOver={roundOver}
          finished={finished}
          arrive={animate}
        />
      </div>
    </div>
  );
}
