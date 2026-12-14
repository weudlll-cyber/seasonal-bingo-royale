/**
 * @file   apps/web/src/host/HostLobby.tsx
 * @module web/host
 * @brief  The host's console while the match is open: notice, players, start (01 §7.6, D16).
 *
 * Responsibility: the layout is two columns (owner decision of 2026-12-06): the notice, the
 *                 registration status and the players on the left, a compact control column on the
 *                 right with every button at the kit's normal height. The notice ("Your match is open —
 *                 players can join now …", "… is full …" or "… is starting …") with the registration
 *                 status (../game/Registration; not while the countdown runs); the joined players, each
 *                 with their figure's bust (../components/PlayerFigure, 2026-12-08), in the one list
 *                 that scrolls on this screen (../components/PlayerPills; the console fills the
 *                 window and the abort row is one line, ./hostLobby.css: owner decision of
 *                 2026-12-10, nothing else scrolls or is cut); "Fill
 *                 with N players" (dev only, N within the server's player range; it only fills,
 *                 it never starts the match; gone once the match is full or starting); for a set start time the switch "Start automatically
 *                 at the start time" (until the countdown runs) and the notice when the automatic
 *                 start found too few players; Start match (disabled with the reason while
 *                 maintenance is on, D22) or the running countdown; "Abort match" with a reason
 *                 (./AbortMatch), which leads every screen to the cancelled-match page (D17).
 * Depends on:     react, ../components/PlayerFigure, ../components/PlayerPills, ../game/labels, ../game/Registration, ../game/useLiveMatch, ../playback,
 *                 ../shell/http, ../shell/session, ../shell/useMaintenance, ./TimingFields,
 *                 ./AbortMatch, ./hostLobby.css
 * Used by:        ./HostConsole
 * Spec:           docs/spec/01-game-design.md §7.6; docs/spec/05-api-design.md §2.3, §3
 */
import { useState, type ReactElement } from 'react';

import { PlayerBust } from '../components/PlayerFigure.js';
import { PlayerPills } from '../components/PlayerPills.js';
import { problemText } from '../game/labels.js';
import { RegistrationStatus } from '../game/Registration.js';
import type { LiveState } from '../game/useLiveMatch.js';
import type { PlaybackView } from '../playback.js';
import { api, ApiError } from '../shell/http.js';
import { useLimits, useSession } from '../shell/session.js';
import { useMaintenanceState } from '../shell/useMaintenance.js';
import { AbortMatch } from './AbortMatch.js';
import { AutoStartBox } from './TimingFields.js';
import './hostLobby.css';

export function HostLobby({
  live,
  view,
}: {
  readonly live: LiveState;
  readonly view: PlaybackView;
}): ReactElement {
  const [message, setMessage] = useState<string | null>(null);
  const call = (path: string, body: unknown): void => {
    api(`/matches/${live.match.code}/${path}`, { method: 'POST', body })
      .then(() => {
        setMessage(null);
      })
      .catch((e: unknown) => {
        setMessage(e instanceof ApiError ? problemText(e.code, e.reason) : problemText(''));
      });
  };
  return (
    // Two columns where there is width (./hostLobby.css): who is there, and what the host does.
    <section className="sk-panel sk-panel--bare host-lobby">
      <div className="sbr-stack host-lobby__info">
        <OpenNotice match={live.match} />
        <h2>
          Players {live.match.players} / {live.match.maxPlayers}
        </h2>
        <PlayerPills testId="host-players">
          {view.standings.map((p) => (
            <li key={p.accountId}>
              <PlayerBust name={p.accountId} /> {p.accountId}
            </li>
          ))}
        </PlayerPills>
      </div>
      <div className="sbr-stack host-lobby__controls">
        {import.meta.env.DEV && !live.match.full && live.match.startsAt === null ? (
          <BotFill
            onFill={(upTo) => {
              call('bots', { upTo });
            }}
          />
        ) : null}
        <StartControls match={live.match} call={call} />
        {message !== null ? <p className="lobby-error">{message}</p> : null}
        <AbortMatch code={live.match.code} />
      </div>
    </section>
  );
}

// Website mode: the open sign-up listed on the website, switchable until the countdown (D50).
function WebsiteBox(props: {
  readonly match: LiveState['match'];
  readonly counting: boolean;
  readonly call: (path: string, body: unknown) => void;
}): ReactElement {
  return (
    <label className="sbr-row host-website">
      <input
        type="checkbox"
        data-testid="host-website"
        checked={props.match.showOnWebsite}
        disabled={props.counting}
        onChange={(e) => {
          props.call('website', { show: e.target.checked });
        }}
      />
      Show on the Seasonal Entertainment website
    </label>
  );
}

// The switch for a set start time, the notice when it found too few players, and Start
// match (disabled during maintenance) or the running countdown.
function StartControls({
  match,
  call,
}: {
  readonly match: LiveState['match'];
  readonly call: (path: string, body: unknown) => void;
}): ReactElement {
  const rule = match.settings.startRule;
  const counting = match.startsAt !== null;
  // D22: while maintenance is on the server refuses Start; say so before the click.
  const maintenance = useMaintenanceState();
  const held = maintenance?.on === true;
  const website = useSession().session?.authMode === 'website';
  return (
    <>
      {rule.kind === 'at' ? (
        <AutoStartBox
          testId="host-start-auto"
          checked={rule.auto}
          disabled={counting}
          onChange={(auto) => {
            call('auto-start', { auto });
          }}
        />
      ) : null}
      {website && !match.testRound ? (
        <WebsiteBox match={match} counting={counting} call={call} />
      ) : null}
      {match.tooFewAtStart ? (
        <p className="lobby-error" role="status" data-testid="host-too-few">
          Not enough players at the start time — start it yourself or abort.
        </p>
      ) : null}
      {counting ? (
        <p className="countdown" data-testid="host-countdown">
          Starting… players see the countdown.
        </p>
      ) : (
        <div className="sbr-row">
          <button
            type="button"
            className="sk-btn sk-btn--primary"
            data-testid="start-match"
            disabled={held}
            onClick={() => {
              call('start', {});
            }}
          >
            Start match
          </button>
          {held ? (
            <span className="lobby-error" role="status" data-testid="start-maintenance">
              {problemText('MAINTENANCE', maintenance.reason)}
            </span>
          ) : null}
        </div>
      )}
    </>
  );
}

// What the notice says: whether anyone can still join (played match of 2026-12-14: a full,
// starting match still told the host that players could join).
function noticeText(match: LiveState['match']): string {
  if (match.startsAt !== null) return `Your match is starting (code ${match.code}).`;
  if (match.full) return `Your match is full — nobody else can join (code ${match.code}).`;
  return `Your match is open — players can join now from the lobby (code ${match.code}).`;
}

// Right after Create match and while the lobby is open: where players find it, how it starts.
// While the countdown runs, the countdown below says "Starting…"; the start rule is over then.
function OpenNotice({ match }: { readonly match: LiveState['match'] }): ReactElement {
  return (
    <>
      <p className="open-notice" role="status" data-testid="open-match-notice">
        {noticeText(match)}
      </p>
      {match.startsAt === null ? (
        <p className="sbr-muted">
          <RegistrationStatus match={match} testId="host-start-rule" />
        </p>
      ) : null}
    </>
  );
}

// Development only: fill the lobby with bots that mark automatically.
function BotFill({ onFill }: { readonly onFill: (upTo: number) => void }): ReactElement {
  const [bots, setBots] = useState(20);
  // The server's player range (admin-area §8 (m)).
  const players = useLimits()?.players;
  return (
    <div className="sbr-row host-bots">
      <label className="sbr-row">
        Fill with
        <input
          className="sk-input"
          style={{ width: '6rem' }}
          type="number"
          min={players?.min}
          max={players?.max}
          value={bots}
          data-testid="bots-up-to"
          onChange={(e) => {
            setBots(Number(e.target.value));
          }}
        />
        players
      </label>
      <button
        type="button"
        className="sk-btn"
        data-testid="fill-bots"
        onClick={() => {
          onFill(bots);
        }}
      >
        Fill with bots
      </button>
    </div>
  );
}
