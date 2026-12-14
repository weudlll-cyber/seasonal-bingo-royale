/**
 * @file   apps/web/src/game/WideBall.tsx
 * @module web/game
 * @brief  The current number and the newest drawn numbers in a wide screen's left column.
 *
 * Responsibility: the ball at the end of the ball machine's tube with its speed-window bar; "Last
 *                 numbers", small balls (owner decision of 2026-12-05), beside the drum under the
 *                 ball, and the "Speed window" line under the machine (2026-12-07), on a player's
 *                 or spectator's screen and on the host console. A viewer who cannot tap sees
 *                 neither the bar nor the line. Display only.
 * Depends on:     react, ./ArenaBall, ./LastNumbers, ./liveTypes (type), ./useLanding (type),
 *                 ./useLiveMatch (types), ../playback (types)
 * Used by:        ./WideArena, ../host/WideConsole
 * Spec:           docs/spec/01-game-design.md §6, §13; docs/concepts/fit-audit.md §12
 */
import type { ReactElement } from 'react';

import type { PlaybackView } from '../playback.js';
import { ArenaBall } from './ArenaBall.js';
import { LastNumbers, SpeedWindowLine } from './LastNumbers.js';
import type { MatchSummary } from './liveTypes.js';
import type { BallFeed } from './useLanding.js';
import type { LiveState } from './useLiveMatch.js';

export function WideBall({
  result,
  view,
  ball: feed,
  tapping,
  match,
}: {
  readonly result: LiveState['view'];
  readonly view: PlaybackView;
  // The ball's draws, the newest one while it is on its way, and how it arrives (./useLanding).
  readonly ball: BallFeed;
  // The viewer taps their own card.
  readonly tapping: boolean;
  // The match, for the arena's ball machine.
  readonly match: Pick<MatchSummary, 'settings' | 'mode'>;
}): ReactElement {
  const ball = {
    speedWindowMs: result.speedWindowMs,
    showWindow: tapping,
    roundOver: view.roundOver,
    finished: view.finished,
  };
  // "Last numbers" stand beside the drum under the ball (owner decision of 2026-12-07, so the left
  // column fits without a scrollbar); the speed-window line under the machine.
  const lastNumbers = (
    <LastNumbers
      draws={view.drawsSoFar}
      speedWindowMs={result.speedWindowMs}
      showWindow={false}
      paused={view.roundOver}
      // The big spot takes the next ball at once (`feed`), so the row takes the one before it.
      onTheWay={!feed.arrival.landed}
    />
  );
  return (
    <>
      <div className="arena-ball">
        <ArenaBall beside match={match} ball={feed} under={lastNumbers} {...ball} />
      </div>
      {tapping ? (
        <div className="arena-ticker">
          <SpeedWindowLine speedWindowMs={result.speedWindowMs} />
        </div>
      ) : null}
    </>
  );
}
