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
 *                 2026-12-05); the host console passes none and keeps the plain ball. Display
 *                 only.
 * Depends on:     react, ../components/DrawTicker, ./ArenaBall, ./CurrentBall, ./LastNumbers,
 *                 ./liveTypes (type), ./useLiveMatch (types), ../playback (types)
 * Used by:        ./WideArena, ../host/WideConsole
 * Spec:           docs/spec/01-game-design.md §6, §13; docs/concepts/fit-audit.md §12
 */
import type { ReactElement } from 'react';

import { DrawTicker } from '../components/DrawTicker.js';
import type { PlaybackView } from '../playback.js';
import { ArenaBall } from './ArenaBall.js';
import { CurrentBall } from './CurrentBall.js';
import { LastNumbers } from './LastNumbers.js';
import type { MatchSummary } from './liveTypes.js';
import type { LiveState } from './useLiveMatch.js';

export function WideBall({
  result,
  view,
  tapping,
  last,
  match,
  host = false,
}: {
  readonly result: LiveState['view'];
  readonly view: PlaybackView;
  // The viewer taps their own card.
  readonly tapping: boolean;
  // How many of the newest drawn numbers show (the plain ball's row).
  readonly last: number;
  // The match, for the arena's ball machine; none on the host console.
  readonly match?: Pick<MatchSummary, 'settings' | 'mode'>;
  // The host console: "Last numbers" has no heading before the first draw.
  readonly host?: boolean;
}): ReactElement {
  return (
    <>
      <div className="arena-ball">
        {match === undefined ? (
          <CurrentBall
            draws={view.drawsSoFar}
            speedWindowMs={result.speedWindowMs}
            showWindow={tapping}
            roundOver={view.roundOver}
            finished={view.finished}
          />
        ) : (
          <ArenaBall
            beside
            match={match}
            draws={view.drawsSoFar}
            speedWindowMs={result.speedWindowMs}
            showWindow={tapping}
            roundOver={view.roundOver}
            finished={view.finished}
          />
        )}
      </div>
      <div className="arena-ticker">
        {match === undefined ? (
          <DrawTicker
            draws={view.drawsSoFar}
            speedWindowMs={result.speedWindowMs}
            showWindow={tapping}
            paused={view.roundOver}
            last={last}
          />
        ) : (
          <LastNumbers
            draws={view.drawsSoFar}
            speedWindowMs={result.speedWindowMs}
            showWindow={tapping}
            paused={view.roundOver}
            captionAfterFirst={host}
          />
        )}
      </div>
    </>
  );
}
