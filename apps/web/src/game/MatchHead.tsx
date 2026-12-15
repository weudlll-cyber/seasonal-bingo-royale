/**
 * @file   apps/web/src/game/MatchHead.tsx
 * @module web/game
 * @brief  The one head row of a match screen on a wide page (owner decision of 2026-11-28).
 *
 * Responsibility: the title, LIVE (or "In progress") right after it, the progress text, between
 *                 rounds "Waiting for the host to start round N" or "Next round in N s", and at
 *                 the right the match's settings behind a small link and the screen's own actions
 *                 (the player's "Host console"). Where the row cannot hold it, the waiting or
 *                 countdown text goes to a second line under the title. The host's console
 *                 leaves "Waiting for the host" out: its own controls say the wait. Display only.
 * Depends on:     react, ../playback (types), ../shell/session (useServerCountdown), ./labels,
 *                 ./useLiveMatch (types)
 * Used by:        ./WideArena, ../host/WideConsole
 * Spec:           docs/spec/01-game-design.md §13; docs/concepts/fit-audit.md §12
 */
import type { ReactElement, ReactNode } from 'react';

import { TestMark } from '../components/TestMark.js';
import type { PlaybackView } from '../playback.js';
import { useServerCountdown } from '../shell/session.js';
import { nextRoundLine, rulesLine, runningBadge } from './labels.js';
import type { LiveState } from './useLiveMatch.js';

interface MatchHeadProps {
  readonly live: LiveState;
  readonly view: PlaybackView;
  // The progress text, in the screen's own words.
  readonly progress: ReactNode;
  // The rules line in the screen's own words; the match's by default.
  readonly rules?: string;
  readonly actions?: ReactNode;
  // The host's own console.
  readonly ofHost?: boolean;
}

export function MatchHead(props: MatchHeadProps): ReactElement {
  const { live, view, progress, actions } = props;
  return (
    // A fixed part of the fit, like the columns under it: the fit measures from the first fixed
    // part, so an unmarked head's height would not be counted.
    <header className="match-head" data-sk-fit-fixed>
      <div className="match-head__text">
        <h1>{live.match.title}</h1>
        <TestMark round={live.match.testRound} />
        {live.match.status === 'running' ? (
          <span className="sk-badge-live">{runningBadge(live.match.mode)}</span>
        ) : null}
        <p className="sbr-muted">{progress}</p>
        <PauseLine live={live} view={view} ofHost={props.ofHost === true} />
      </div>
      <div className="match-head__actions">
        <details className="rules-info">
          <summary>Match settings</summary>
          <p>{props.rules ?? rulesLine(live.match)}</p>
        </details>
        {actions}
      </div>
    </header>
  );
}

// Between rounds: waiting for the host (D14), or the countdown of a timed pause.
function PauseLine({
  live,
  view,
  ofHost,
}: {
  readonly live: LiveState;
  readonly view: PlaybackView;
  readonly ofHost: boolean;
}): ReactElement | null {
  const timed = view.roundOver && !view.finished ? live.match.nextRoundAt : null;
  const left = useServerCountdown(timed);
  if (view.finished) return null;
  if (live.match.waitingForHost) {
    return ofHost ? null : (
      <p className="match-head__pause" role="status" data-testid="waiting-for-host">
        Waiting for the host to start round {view.currentRound + 2}
      </p>
    );
  }
  if (left === null || left === 0) return null;
  return (
    <p className="match-head__pause" data-testid="interlude-countdown">
      {nextRoundLine(left)}
    </p>
  );
}
