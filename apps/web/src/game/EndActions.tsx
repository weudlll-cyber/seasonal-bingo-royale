/**
 * @file   apps/web/src/game/EndActions.tsx
 * @module web/game
 * @brief  What to do once a match is over: verify it, back to the lobby, or host another match.
 *
 * Responsibility: under the final placement or the cancelled page: "Verify this match"
 *                 (the revealed seed, 01 §9) and "Back to the lobby" for everyone; the host
 *                 also gets "Host another match" first; with `call` "Join the call" follows
 *                 "Back to the lobby", a button of the same style. The buttons keep their own
 *                 width, side by side in one row while the box holds them all, else all one under
 *                 the other, never one alone on a second line (./useOneRow,
 *                 ../components/results.css; owner decision of 2026-12-07, picture review of
 *                 2026-12-08). Links only, through the router.
 * Depends on:     react, ../shell/router, ../shell/sharedCall, ./useOneRow
 * Used by:        ./ArenaNotice, ./WideArena, ../host/HostConsole, ../host/WideConsole,
 *                 ./MatchCancelled
 * Spec:           docs/spec/01-game-design.md §13, §9
 */
import { useRef, type ReactElement } from 'react';

import { hrefOf } from '../shell/router.js';
import { ResultCallLink } from '../shell/sharedCall.js';
import { useOneRow } from './useOneRow.js';

export function EndActions({
  host,
  code,
  call = false,
}: {
  readonly host: boolean;
  readonly code: string;
  // The result of a played match: "Join the call" joins the buttons (only while a call is live).
  readonly call?: boolean;
}): ReactElement {
  const box = useRef<HTMLElement>(null);
  // One row while it holds every button, else all of them one under the other (./useOneRow).
  const oneRow = useOneRow(box);
  return (
    <nav
      ref={box}
      className={oneRow ? 'end-actions' : 'end-actions is-stacked'}
      aria-label="After the match"
      data-testid="end-actions"
    >
      {host ? (
        <a className="sk-btn sk-btn--primary" href={hrefOf({ name: 'hostNew' })}>
          Host another match
        </a>
      ) : null}
      <a className={host ? 'sk-btn' : 'sk-btn sk-btn--primary'} href={hrefOf({ name: 'lobby' })}>
        Back to the lobby
      </a>
      {call ? <ResultCallLink className="sk-btn" /> : null}
      <a className="sk-btn" href={hrefOf({ name: 'verify', code })} data-testid="verify-link">
        Verify this match
      </a>
    </nav>
  );
}
