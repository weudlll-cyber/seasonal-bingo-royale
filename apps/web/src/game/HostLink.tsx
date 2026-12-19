/**
 * @file   apps/web/src/game/HostLink.tsx
 * @module web/game
 * @brief  The way to the host console for the match's host on the player-side screens.
 *
 * Responsibility: when the server says the signed-in account hosts this match (`youHost`),
 *                 show "Host console" on a secondary button beside the title (on a phone on a
 *                 line under it, owner answer of 2026-12-15), which opens the console in a new
 *                 tab (D25), so a host who plays along keeps the player screen; for everyone
 *                 else nothing. One form for the wide and the stacked screens (owner decisions
 *                 of 2026-11-28 and 2026-11-30).
 * Depends on:     react, ../shell/router, ./useLiveMatch (types)
 * Used by:        ./MatchScreen (the arena; not the waiting room), ./WideArena
 * Spec:           docs/spec/01-game-design.md §13
 */
import type { ReactElement } from 'react';

import { hrefOf } from '../shell/router.js';
import type { MatchSummary } from './useLiveMatch.js';

export function HostLink({ match }: { readonly match: MatchSummary }): ReactElement | null {
  if (match.youHost !== true) return null;
  return (
    <a
      className="sk-btn"
      href={hrefOf({ name: 'host', code: match.code })}
      // D25: the console in a new tab; the player screen stays where it is.
      target="_blank"
      rel="noopener"
      data-testid="open-host-console"
    >
      Host console
    </a>
  );
}
