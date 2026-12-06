/**
 * @file   apps/web/src/game/EndActions.tsx
 * @module web/game
 * @brief  What to do once a match is over: verify it, back to the lobby, or host another match.
 *
 * Responsibility: under the final placement or the cancelled page: "Verify this match"
 *                 (the revealed seed, 01 §9) and "Back to the lobby" for everyone; the host
 *                 also gets "Host another match"; with `call` "Back to the call" stands first, a
 *                 button of the same style. The buttons are one row where it holds them all, else
 *                 one under the other (../components/results.css: never one button alone on a
 *                 second line; owner decisions of 2026-12-06, evening). Links only, through the
 *                 router.
 * Depends on:     react, ../shell/router
 * Used by:        ./ArenaNotice, ../host/HostConsole, ./MatchCancelled
 * Spec:           docs/spec/01-game-design.md §13, §9
 */
import type { ReactElement } from 'react';

import { hrefOf } from '../shell/router.js';
import { ResultCallLink } from '../shell/sharedCall.js';

export function EndActions({
  host,
  code,
  call = false,
}: {
  readonly host: boolean;
  readonly code: string;
  // The result of a played match: "Back to the call" joins the buttons (only while a call is live).
  readonly call?: boolean;
}): ReactElement {
  return (
    <div className="end-actions-box">
      <nav className="end-actions" aria-label="After the match" data-testid="end-actions">
        {call ? <ResultCallLink className="sk-btn" /> : null}
        {host ? (
          <a className="sk-btn sk-btn--primary" href={hrefOf({ name: 'hostNew' })}>
            Host another match
          </a>
        ) : null}
        <a className={host ? 'sk-btn' : 'sk-btn sk-btn--primary'} href={hrefOf({ name: 'lobby' })}>
          Back to the lobby
        </a>
        <a className="sk-btn" href={hrefOf({ name: 'verify', code })} data-testid="verify-link">
          Verify this match
        </a>
      </nav>
    </div>
  );
}
