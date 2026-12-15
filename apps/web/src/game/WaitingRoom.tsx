/**
 * @file   apps/web/src/game/WaitingRoom.tsx
 * @module web/game
 * @brief  The waiting room before a match starts: rules, players, countdown, join (WP-12).
 *
 * Responsibility: show the match's title, game type, prizes (classic types) and rules in
 *                 plain words, in a royale what each season does (./SeasonsOverview, a disclosure
 *                 under those facts), every player who joined (their figure's bust before the
 *                 name, ../components/PlayerFigure, 2026-12-08) in the one list that scrolls on this
 *                 screen (../components/PlayerPills; the room fills the window, owner decision of
 *                 2026-12-10), the registration status
 *                 (./Registration: the host, a set time with a live countdown, or places
 *                 left, or "Full"), and the 10-second countdown to the first round once it runs. A signed-in
 *                 player who has not joined yet gets a Join button while a place is left. No host link here: the host's console has its own tab
 *                 (Manage in the lobby, the test page opens it; QUICKTEST-GUIDE-2).
 * Depends on:     react, ../account/WebsiteSignIn, ../components/PlayerFigure, ../components/PlayerPills, ../components/StepBadges, ../shell/http, ../shell/session, ../shell/session,
 *                 ../playback (types), ./useLiveMatch, ./labels, ./Registration, ./SeasonsOverview
 * Used by:        ./MatchScreen
 * Spec:           docs/spec/01-game-design.md §3a, §5, §6; docs/spec/05-api-design.md §2.3
 */
import type { ReactElement } from 'react';

import { useSignInToPlay } from '../account/WebsiteSignIn.js';
import { PlayerBust } from '../components/PlayerFigure.js';
import { PlayerPills } from '../components/PlayerPills.js';
import { NameSteps, StepsByName } from '../components/StepBadges.js';
import { TestMark } from '../components/TestMark.js';
import type { PlaybackView } from '../playback.js';
import { api } from '../shell/http.js';
import { useServerCountdown, useSession } from '../shell/session.js';
import { gameTypeName, prizeName, rulesLine } from './labels.js';
import { RegistrationStatus } from './Registration.js';
import { SeasonsOverview } from './SeasonsOverview.js';
import type { LiveState } from './useLiveMatch.js';

export function WaitingRoom({
  live,
  view,
}: {
  readonly live: LiveState;
  readonly view: PlaybackView;
}): ReactElement {
  const joined = live.me !== null;
  return (
    // fit-window: the room fills the window below the top bar, so only the players' list scrolls.
    <div className="sbr-stack waiting fit-window" data-testid="waiting-room">
      <header className="sbr-stack">
        <h1>{live.match.title}</h1>
        <TestMark round={live.match.testRound} />
        <p className="sbr-muted">
          {gameTypeName(live.match.gameType)} · {rulesLine(live.match)}
        </p>
        {live.match.prizes.length > 0 ? (
          <p className="sbr-row">
            {live.match.prizes.map((p) => (
              <span key={p} className="sk-chip">
                {prizeName(p)}
              </span>
            ))}
          </p>
        ) : null}
      </header>
      <div className="waiting-body">
        {/* Royale only: what each season does once collected, from the frozen ruleset; a desktop
            shows it beside the players and Join (./seasonsOverview.css), a phone above them. */}
        <SeasonsOverview result={live.view} />
        <div className="sbr-stack waiting-main">
          <Countdown startsAt={live.match.startsAt} />
          <section className="sk-panel sk-panel--bare">
            <h2>
              Players {live.match.players} / {live.match.maxPlayers}
            </h2>
            <PlayerPills testId="waiting-players">
              <StepsByName players={live.view.players}>
                {view.standings.map((p) => (
                  <li key={p.accountId} className={p.isOwner ? 'is-me' : undefined}>
                    <PlayerBust name={p.accountId} /> {p.accountId}
                    <NameSteps name={p.accountId} />
                    {p.isOwner ? ' (you)' : ''}
                  </li>
                ))}
              </StepsByName>
            </PlayerPills>
          </section>
          {joined || live.match.full ? null : <JoinAction code={live.match.code} />}
          <p className="sbr-muted" data-testid="start-rule">
            {joined ? 'You are in. ' : ''}
            <RegistrationStatus match={live.match} testId="registration" />
          </p>
        </div>
      </div>
    </div>
  );
}

// Join for a player who may; in website mode without an account "Sign in to join", which
// goes to the website login and back (D43).
function JoinAction({ code }: { readonly code: string }): ReactElement | null {
  const { can } = useSession();
  const signIn = useSignInToPlay();
  if (can('match.join')) {
    return (
      <button
        type="button"
        className="sk-btn sk-btn--primary sk-btn--big"
        data-testid="join-match"
        onClick={() => void api(`/matches/${code}/join`, { method: 'POST', body: {} })}
      >
        Join this match
      </button>
    );
  }
  if (signIn === null) return null;
  return (
    <a className="sk-btn sk-btn--primary sk-btn--big" href={signIn} data-testid="sign-in-to-join">
      Sign in to join
    </a>
  );
}

// The real countdown before the first round (10 s; a set time shows in the registration line).
function Countdown({ startsAt }: { readonly startsAt: number | null }): ReactElement | null {
  const left = useServerCountdown(startsAt);
  if (left === null) return null;
  return (
    <p className="countdown" data-testid="countdown" aria-live="polite">
      Starting in <strong>{left}</strong> s
    </p>
  );
}
