/**
 * @file   apps/web/src/game/WideBall.tsx
 * @module web/game
 * @brief  The current number and the newest drawn numbers in a wide screen's left column.
 *
 * Responsibility: the ball with its speed-window bar and below it the newest drawn numbers,
 *                 as many as asked for, in a row that does not scroll (owner decision of
 *                 2026-11-28); for a player still in also the "Speed window" line. A viewer
 *                 who cannot tap sees neither the bar nor the line. With `match` (the arena of
 *                 a player or spectator) the ball stands at the end of the ball machine's tube
 *                 and the numbers are "Last numbers", small balls (owner decision of
 *                 2026-12-05), beside the drum under the ball, with the "Speed window" line under
 *                 the machine (2026-12-07); the host console passes none and keeps the plain
 *                 ball. Display only.
 * Depends on:     react, ../components/DrawTicker, ./ArenaBall, ./CurrentBall, ./LastNumbers,
 *                 ./liveTypes (type), ./useLiveMatch (types), ../playback (types)
 * Used by:        ./WideArena, ../host/WideConsole
 * Spec:           docs/spec/01-game-design.md §6, §13; docs/concepts/fit-audit.md §12
 */
import type { ComponentProps, ReactElement } from 'react';

import { DrawTicker } from '../components/DrawTicker.js';
import type { PlaybackView } from '../playback.js';
import { ArenaBall } from './ArenaBall.js';
import { CurrentBall } from './CurrentBall.js';
import { LastNumbers, SpeedWindowLine } from './LastNumbers.js';
import type { MatchSummary } from './liveTypes.js';
import type { LiveState } from './useLiveMatch.js';

export function WideBall({
  result,
  view,
  tapping,
  last,
  match,
}: {
  readonly result: LiveState['view'];
  readonly view: PlaybackView;
  // The viewer taps their own card.
  readonly tapping: boolean;
  // How many of the newest drawn numbers show (the plain ball's row).
  readonly last: number;
  // The match, for the arena's ball machine; none on the host console.
  readonly match?: Pick<MatchSummary, 'settings' | 'mode'>;
}): ReactElement {
  const ball = {
    draws: view.drawsSoFar,
    speedWindowMs: result.speedWindowMs,
    showWindow: tapping,
    roundOver: view.roundOver,
    finished: view.finished,
  };
  if (match === undefined) {
    const ticker = { speedWindowMs: result.speedWindowMs, showWindow: tapping, last };
    return <PlainBall ball={ball} ticker={ticker} />;
  }
  // The arena: "Last numbers" stand beside the drum under the ball (owner decision of 2026-12-07,
  // so the left column fits without a scrollbar); the speed-window line under the machine.
  const lastNumbers = (
    <LastNumbers
      draws={view.drawsSoFar}
      speedWindowMs={result.speedWindowMs}
      showWindow={false}
      paused={view.roundOver}
    />
  );
  return (
    <>
      <div className="arena-ball">
        <ArenaBall beside match={match} under={lastNumbers} {...ball} />
      </div>
      {tapping ? (
        <div className="arena-ticker">
          <SpeedWindowLine speedWindowMs={result.speedWindowMs} />
        </div>
      ) : null}
    </>
  );
}

// The host console: the plain ball and under it the row of the newest drawn numbers.
function PlainBall({
  ball,
  ticker,
}: {
  readonly ball: ComponentProps<typeof CurrentBall>;
  readonly ticker: {
    readonly speedWindowMs: number;
    readonly showWindow: boolean;
    readonly last: number;
  };
}): ReactElement {
  return (
    <>
      <div className="arena-ball">
        <CurrentBall {...ball} />
      </div>
      <div className="arena-ticker">
        <DrawTicker draws={ball.draws} paused={ball.roundOver} {...ticker} />
      </div>
    </>
  );
}
