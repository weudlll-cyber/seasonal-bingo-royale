/**
 * @file   apps/web/src/game/Lobby.tsx
 * @module web/game
 * @brief  The lobby: open, running and just-finished matches, to join or watch (WP-12).
 *                 Cancelled matches open their end page (D17).
 *
 * Responsibility: list GET /matches (refreshed every 3 s unless changed in "Screens and texts",
 *                 admin-area §8 (i)) as cards: title, game type, status, code, players, draw mode,
 *                 missed-number rule, and for an open match its registration (./Registration);
 *                 "Manage" for the host (server says who) while open or running, "Join" for an
 *                 open lobby with a place left (signed-in players; full reads "Full"), "Watch" or
 *                 "View". Join calls POST /matches/:code/join and opens the match. A signed-in
 *                 player's unfinished matches come first, from the same answer (./MyMatches, D39).
 *                 Without a session it points to the sign-in buttons. On a phone the page scrolls
 *                 as a whole (the main's own scroller, owner decision
 *                 of 2026-12-06); on a desktop the window holds the heading and "My matches" and
 *                 the cards scroll in their own box (./LobbyScroll, owner decision of 2026-12-11).
 *                 The entries are in ./lobbyOrder's order,
 *                 the finished and cancelled ones last under their caption. On a wide page
 *                 (owner decision of 2026-11-28) the heading and its sentence share a line and a
 *                 card's first row holds the title, LIVE and the buttons; LIVE then stands for
 *                 the "Running" chip.
 * Depends on:     @seasonal/kit/react, react, @sbr/contracts (types), ../account/WebsiteSignIn,
 *                 ../shell/http, ../shell/router, ../shell/session, @seasonal/kit/react (useDockView),
 *                 ./useLiveMatch (types), ./labels, ./LobbyScroll, ./MyMatches, ./Registration, ./game.css
 * Used by:        ../shell/AppShell, ../host/YourMatches
 * Spec:           docs/spec/05-api-design.md §2.3; docs/spec/01-game-design.md §3a, §5, §6, §13 (D39)
 */
import type { MyMatch } from '@sbr/contracts';
import { ActionMessage, LoadState, useDockView } from '@seasonal/kit/react';
import { useEffect, useState, type ReactElement } from 'react';

import { useSignInToPlay } from '../account/WebsiteSignIn.js';
import { TestMark } from '../components/TestMark.js';
import { api, ApiError } from '../shell/http.js';
import { hrefOf, navigate } from '../shell/router.js';
import { useScreens, useSession } from '../shell/session.js';
import { gameTypeName, problemText, rulesLine, runningBadge, statusName } from './labels.js';
import { orderLobby } from './lobbyOrder.js';
import { LobbyScroll } from './LobbyScroll.js';
import { MyMatches } from './MyMatches.js';
import { RegistrationStatus } from './Registration.js';
import type { MatchSummary } from './useLiveMatch.js';
import './game.css';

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
  const { can } = useSession();
  const wide = useDockView() === 'desktop';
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
  // Running, open, upcoming; the finished and cancelled apart under their caption.
  const order = orderLobby(matches ?? [], Date.now());
  const item = (m: MatchSummary): ReactElement => (
    <LobbyItem
      key={m.code}
      match={m}
      canJoin={can('match.join')}
      onJoin={join}
      signIn={signIn}
      wide={wide}
    />
  );
  return (
    <div className={`sbr-stack lobby${wide ? ' lobby--wide' : ''}`}>
      <LobbyHead />
      {(joinError ?? error) === null ? null : (
        <ActionMessage tone="error">{joinError ?? error}</ActionMessage>
      )}
      <LobbyScroll boxed={wide}>
        <MyMatches matches={mine} wide={wide} />
        {matches === null ? <LoadState status="loading" /> : null}
        {matches?.length === 0 ? (
          <p className="sk-panel sk-panel--bare sbr-muted" data-testid="lobby-empty">
            No match is open right now.{can('match.create') ? ' Host one with “Host a match”.' : ''}
          </p>
        ) : null}
        <ul className="lobby-list" data-testid="lobby-list">
          {order.open.map(item)}
        </ul>
        {order.done.length === 0 ? null : (
          <>
            <h2 className="lobby-done-head">Finished and cancelled</h2>
            <ul className="lobby-list" data-testid="lobby-done">
              {order.done.map(item)}
            </ul>
          </>
        )}
      </LobbyScroll>
    </div>
  );
}

function LobbyHead(): ReactElement {
  const signedIn = (useSession().session?.account ?? null) !== null;
  return (
    <div className="lobby-head">
      <h1>Lobby</h1>
      <p className="sbr-muted">
        {signedIn
          ? 'Join an open match, watch one that is running, or see how a finished one ended.'
          : 'Sign in to join a match. You can watch without signing in.'}
      </p>
    </div>
  );
}

interface LobbyItemProps {
  readonly match: MatchSummary;
  readonly canJoin: boolean;
  readonly onJoin: (code: string) => void;
  readonly signIn: string | null;
  readonly wide?: boolean;
}

// The signed-in account hosts this match and it can still be run (server says so).
export function manageable(m: MatchSummary): boolean {
  return m.youHost === true && (m.status === 'lobby' || m.status === 'running');
}

function LobbyItem(props: LobbyItemProps): ReactElement {
  const { match: m, wide = false } = props;
  const done = m.status === 'finished' || m.status === 'aborted';
  const actions = (
    <div className="sbr-row lobby-item-actions" data-sk-row>
      <LobbyAction {...props} />
      <a className="sk-btn" href={hrefOf({ name: 'match', code: m.code })}>
        {done ? 'View' : 'Watch'}
      </a>
    </div>
  );
  // A card is a block of lines: each line is a row to the kit's least rows (`data-sk-row`).
  return (
    <li className="sk-panel sk-panel--bare lobby-item" data-testid={`lobby-match-${m.code}`}>
      <div className="lobby-item-head" data-sk-row>
        <h2>{m.title}</h2>
        <TestMark round={m.testRound} />
        {m.status === 'running' ? (
          <span className="sk-badge-live">{runningBadge(m.mode)}</span>
        ) : null}
        {wide ? actions : null}
      </div>
      <p className="sbr-row" data-sk-row>
        <span className="sk-chip">{gameTypeName(m.gameType)}</span>
        <span className="sk-chip">
          {m.players} / {m.maxPlayers} players
        </span>
        {wide && m.status === 'running' ? null : <span className="sk-chip">{statusName(m)}</span>}
        <span className="sk-chip" data-testid={`code-${m.code}`}>
          Code {m.code}
        </span>
      </p>
      <p className="sbr-muted lobby-item-rules" data-sk-row>
        {rulesLine(m)}
      </p>
      {m.status === 'lobby' ? (
        <p data-sk-row>
          <RegistrationStatus match={m} testId={`registration-${m.code}`} />
        </p>
      ) : null}
      {wide ? null : actions}
    </li>
  );
}

// Manage for the host, Join for a player who may, "Sign in to join" in website mode without an
// account (D43), else nothing.
function LobbyAction({ match: m, canJoin, onJoin, signIn }: LobbyItemProps): ReactElement | null {
  return (
    <>
      {manageable(m) ? (
        <a
          className="sk-btn sk-btn--primary"
          href={hrefOf({ name: 'host', code: m.code })}
          data-testid={`manage-${m.code}`}
        >
          Manage
        </a>
      ) : m.status === 'lobby' && !m.full && canJoin ? (
        <button
          type="button"
          className="sk-btn sk-btn--primary"
          data-testid={`join-${m.code}`}
          onClick={() => {
            onJoin(m.code);
          }}
        >
          Join
        </button>
      ) : m.status === 'lobby' && !m.full && signIn !== null ? (
        <a
          className="sk-btn sk-btn--primary"
          href={signIn}
          data-testid={`sign-in-to-join-${m.code}`}
        >
          Sign in to join
        </a>
      ) : null}
    </>
  );
}
