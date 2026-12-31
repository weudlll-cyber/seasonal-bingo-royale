/**
 * @file   apps/web/src/game/MatchScreen.tsx
 * @module web/game
 * @brief  A live match for a player or spectator: loads it and keeps it current (WP-12/13).
 *
 * Responsibility: load the server's live view (./useLiveMatch) and show ./MatchBody with it, the
 *                 followed player and, for an asynchronous match, "While you were away"
 *                 (./AwaySummary, 01 §11). Until the match is there the kit's loading line, or why
 *                 it cannot be had. Remounted per code.
 * Depends on:     react, @seasonal/kit/react (LoadState), ./useLiveMatch, ./AwaySummary, ./MatchBody
 * Used by:        ../shell/AppShell
 * Spec:           docs/spec/01-game-design.md §3–§13; docs/spec/15-implementation-plan.md WP-12, WP-13
 */
import { LoadState } from '@seasonal/kit/react';
import { useState, type ReactElement } from 'react';

import { useAwaySummary } from './AwaySummary.js';
import { MatchBody } from './MatchBody.js';
import { useLiveMatch } from './useLiveMatch.js';

export function MatchScreen({ code }: { readonly code: string }): ReactElement {
  const { live, error, follow } = useLiveMatch(code);
  // An asynchronous match tells a returning player what happened (01 §11).
  const away = useAwaySummary(code, live?.match.mode === 'async' && live.match.status !== 'lobby');
  const [followed, setFollowed] = useState<string | null>(null);
  if (live === null) {
    return error === null ? (
      <LoadState status="loading" />
    ) : (
      <LoadState status="unavailable">{error}</LoadState>
    );
  }
  const choose = (name: string | null): void => {
    setFollowed(name);
    follow(name);
  };
  return <MatchBody live={live} followed={followed} follow={choose} away={away} />;
}
