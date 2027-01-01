/**
 * @file   apps/web/src/game/Lobby.tsx
 * @module web/game
 * @brief  The lobby: open, running and just-finished matches, to join or watch (WP-12).
 *                 Cancelled matches open their end page (D17).
 *
 * Responsibility: the loading half: list GET /matches (refreshed every 3 s unless changed in
 *                 "Screens and texts", admin-area §8 (i)), with a signed-in player's unfinished
 *                 matches from the same answer (D39), and what the session allows; "Join" calls
 *                 POST /matches/:code/join and opens the match, a refusal is said as a sentence.
 *                 What is drawn from them (the cards, "My matches", the scroll, the wide form) is
 *                 ./LobbyBody, which the screen bench also draws from a recording.
 * Depends on:     @sbr/contracts (types), react, ../account/WebsiteSignIn, ../shell/http, ../shell/router,
 *                 ../shell/session, ./labels, ./LobbyBody, ./useLiveMatch (types)
 * Used by:        ../shell/AppShell, ../host/YourMatches
 * Spec:           docs/spec/05-api-design.md §2.3; docs/spec/01-game-design.md §3a, §5, §6, §13 (D39)
 */
import type { MyMatch } from '@sbr/contracts';
import { useEffect, useState, type ReactElement } from 'react';

import { useSignInToPlay } from '../account/WebsiteSignIn.js';
import { api, ApiError } from '../shell/http.js';
import { navigate } from '../shell/router.js';
import { useScreens, useSession } from '../shell/session.js';
import { problemText } from './labels.js';
import { LobbyBody } from './LobbyBody.js';
import type { MatchSummary } from './useLiveMatch.js';

// GET /matches: the list and, for a signed-in player, their own matches not over (`mine`,
// D39), in one answer every 3 seconds, so the cards and My matches never disagree.
interface MatchList {
  readonly matches: readonly MatchSummary[];
  readonly mine: readonly MyMatch[];
}

export function useMatchList(): {
  readonly matches: readonly MatchSummary[] | null;
  readonly mine: readonly MyMatch[];
  readonly error: string | null;
} {
  const [list, setList] = useState<MatchList | null>(null);
  const [error, setError] = useState<string | null>(null);
  // How often the lobby asks again ("Screens and texts", admin-area §8 (i)).
  const everyMs = useScreens().lobbyRefreshMs;
  useEffect(() => {
    let alive = true;
    const load = (): void => {
      api<MatchList>('/matches')
        .then((r) => {
          if (alive) setList(r);
        })
        .catch(() => {
          if (alive) setError('The lobby is not reachable right now.');
        });
    };
    load();
    const timer = window.setInterval(load, everyMs);
    return () => {
      alive = false;
      window.clearInterval(timer);
    };
  }, [everyMs]);
  return { matches: list?.matches ?? null, mine: list?.mine ?? [], error };
}

export function Lobby(): ReactElement {
  const { can, session } = useSession();
  // Website mode without an account: "Sign in to join" goes to the website login (D43).
  const signIn = useSignInToPlay();
  // Finished matches show their result, cancelled ones their end page (D17).
  const { matches, mine, error } = useMatchList();
  const [joinError, setJoinError] = useState<string | null>(null);
  const join = (code: string): void => {
    api(`/matches/${code}/join`, { method: 'POST', body: {} })
      .then(() => {
        navigate({ name: 'match', code });
      })
      .catch((e: unknown) => {
        setJoinError(
          e instanceof ApiError ? `Could not join: ${problemText(e.code)}` : 'Could not join.',
        );
      });
  };
  return (
    <LobbyBody
      matches={matches}
      mine={mine}
      error={joinError ?? error}
      canJoin={can('match.join')}
      canCreate={can('match.create')}
      signedIn={(session?.account ?? null) !== null}
      signIn={signIn}
      onJoin={join}
    />
  );
}
