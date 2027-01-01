/**
 * @file   apps/web/src/game/LobbyBody.tsx
 * @module web/game
 * @brief  What the lobby draws, from the data it is given: the drawing half of ./Lobby (WP-12).
 *
 * Responsibility: the lobby's cards (title, game type, status, code, players, draw mode, missed-number rule,
 *                 and for an open match its registration, ./Registration), "Manage" for the host (the server says
 *                 who) while open or running, "Join" for an open lobby with a place left (signed-in players; full
 *                 reads "Full"), "Sign in to join" in website mode without an account, "Watch" or "View", a
 *                 signed-in player's unfinished matches first (./MyMatches, D39), the entries in ./lobbyOrder's
 *                 order with the finished and cancelled ones last under their caption. On a phone the page scrolls
 *                 as a whole (the main's own scroller, owner decision of 2026-12-06); on a desktop the window holds
 *                 the heading and "My matches" and the cards scroll in their own box (./LobbyScroll, owner decision
 *                 of 2026-12-11). On a wide page (owner decision of 2026-11-28) the heading and its sentence share
 *                 a line and a card's first row holds the title, LIVE and the buttons; LIVE then stands for the
 *                 "Running" chip. It loads nothing and reads no session: ./Lobby gives it the list and what the
 *                 session allows, the screen bench draws it from a recording (../bench/mounts), and it offers the
 *                 screen it shows to the played match's recorder (../bench/shown).
 * Depends on:     @seasonal/kit/react, react, @sbr/contracts (types), ../bench/shown, ../components/TestMark,
 *                 ../shell/router, ./labels, ./lobbyOrder, ./LobbyScroll, ./MyMatches, ./Registration,
 *                 ./useLiveMatch (types), ./game.css
 * Used by:        ./Lobby, ../bench/mounts
 * Spec:           docs/spec/05-api-design.md §2.3; docs/spec/01-game-design.md §3a, §5, §6, §13 (D39)
 */
import type { MyMatch } from '@sbr/contracts';
import { ActionMessage, LoadState, useDockView } from '@seasonal/kit/react';
import type { ReactElement } from 'react';

import { useShownScreen } from '../bench/shown.js';
import { TestMark } from '../components/TestMark.js';
import { hrefOf } from '../shell/router.js';
import { gameTypeName, rulesLine, runningBadge, statusName } from './labels.js';
import { orderLobby } from './lobbyOrder.js';
import { LobbyScroll } from './LobbyScroll.js';
import { MyMatches } from './MyMatches.js';
import { RegistrationStatus } from './Registration.js';
import type { MatchSummary } from './useLiveMatch.js';
import './game.css';

export interface LobbyBodyProps {
  // The list as the server gave it (null until it has), and the player's own matches not over.
  readonly matches: readonly MatchSummary[] | null;
  readonly mine: readonly MyMatch[];
  // A refusal of the list or of a join, as a sentence.
  readonly error: string | null;
  // What the session allows: join a match, host one, and whether there is an account at all.
  readonly canJoin: boolean;
  readonly canCreate: boolean;
  readonly signedIn: boolean;
  // Website mode without an account: where "Sign in to join" goes (D43).
  readonly signIn: string | null;
  readonly onJoin: (code: string) => void;
}

export function LobbyBody(props: LobbyBodyProps): ReactElement {
  const { matches, mine, error, canJoin, canCreate, signedIn, signIn, onJoin } = props;
  const wide = useDockView() === 'desktop';
  useShownScreen('lobby', { matches, mine, error, canJoin, canCreate, signedIn, signIn }, []);
  // Running, open, upcoming; the finished and cancelled apart under their caption.
  const order = orderLobby(matches ?? [], Date.now());
  const item = (m: MatchSummary): ReactElement => (
    <LobbyItem
      key={m.code}
      match={m}
      canJoin={canJoin}
      onJoin={onJoin}
      signIn={signIn}
      wide={wide}
    />
  );
  return (
    <div className={`sbr-stack lobby${wide ? ' lobby--wide' : ''}`}>
      <LobbyHead signedIn={signedIn} />
      {error === null ? null : <ActionMessage tone="error">{error}</ActionMessage>}
      <LobbyScroll boxed={wide}>
        <MyMatches matches={mine} wide={wide} />
        {matches === null ? <LoadState status="loading" /> : null}
        {matches?.length === 0 ? (
          <p className="sk-panel sk-panel--bare sbr-muted" data-testid="lobby-empty">
            No match is open right now.{canCreate ? ' Host one with “Host a match”.' : ''}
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

function LobbyHead({ signedIn }: { readonly signedIn: boolean }): ReactElement {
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
