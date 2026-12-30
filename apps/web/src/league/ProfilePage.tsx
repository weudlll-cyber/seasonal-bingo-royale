/**
 * @file   apps/web/src/league/ProfilePage.tsx
 * @module web/league
 * @brief  A player's public profile: figures, badges and the last finished matches.
 *
 * Responsibility: ask the server for the profile by display name and show matches played,
 *                 wins, best placement, Season Completes (counted without matches with bots,
 *                 as one line says, D29), the badges and the last 10 finished matches (place of
 *                 how many, whether they gave league points and if not why, a link to the
 *                 match) exactly as sent — no e-mail, no real name (01 §10) — and the corrections
 *                 of the player's league points with their reasons (admin-area §4). An unknown
 *                 name says so. The player's figure bust stands before the name.
 * Depends on:     react, @sbr/contracts (types), @seasonal/kit/react (LoadState, StepBadges, useLoad),
 *                 ../components/PlayerFigure, ../game/labels,
 *                 ../shell/router, ../shell/http, ./league.css
 * Used by:        ../shell/AppShell
 * Spec:           docs/spec/01-game-design.md §10; docs/spec/05-api-design.md §2.2
 */
import type { LeagueOutcome, PlayerProfile, ProfileMatch } from '@sbr/contracts';
import { LoadState, StepBadges, useLoad, type Load } from '@seasonal/kit/react';
import type { ReactElement } from 'react';

import { PlayerBust } from '../components/PlayerFigure.js';
import { pointsDelta } from '../game/labels.js';
import { api, ApiError } from '../shell/http.js';
import { hrefOf } from '../shell/router.js';
import './league.css';

export function ProfilePage({ displayName }: { readonly displayName: string }): ReactElement {
  const loaded = useLoad(() => fetchProfile(displayName), displayName);
  return (
    <section className="sk-panel sk-panel--bare sbr-stack league-page" data-testid="profile-page">
      {loaded.kind === 'ready' && loaded.value !== null ? (
        <Profile p={loaded.value} />
      ) : (
        <>
          <h1>{displayName}</h1>
          <NoProfile loaded={loaded} />
        </>
      )}
      <a className="sk-btn league-back" href={hrefOf({ name: 'leaderboard', periodId: null })}>
        To the leaderboard
      </a>
    </section>
  );
}

// The profile, or null for a name nobody has (the server's NOT_FOUND); any other failure is the load's.
const fetchProfile = (displayName: string): Promise<PlayerProfile | null> =>
  api<PlayerProfile>(`/players/${encodeURIComponent(displayName)}`).catch((e: unknown) => {
    if (e instanceof ApiError && e.code === 'NOT_FOUND') return null;
    throw e;
  });

// What stands in the place of a profile that is not there: loading, unknown name, failed.
function NoProfile({ loaded }: { readonly loaded: Load<PlayerProfile | null> }): ReactElement {
  if (loaded.kind === 'loading') return <LoadState status="loading" />;
  if (loaded.kind === 'failed') {
    return (
      <LoadState status="failed" onRetry={loaded.retry}>
        The profile could not be loaded.
      </LoadState>
    );
  }
  return <LoadState status="unavailable">There is no player with this name.</LoadState>;
}

function Profile({ p }: { readonly p: PlayerProfile }): ReactElement {
  return (
    <>
      <h1 data-testid="profile-name">
        <PlayerBust name={p.displayName} code={p.figure} /> {p.displayName}
        <StepBadges steps={p.steps} />
      </h1>
      <dl className="league-stats">
        <Stat label="Matches played" value={String(p.matchesPlayed)} testId="profile-matches" />
        <Stat label="Wins" value={String(p.wins)} testId="profile-wins" />
        <Stat
          label="Best placement"
          value={p.bestPlacement === null ? '–' : `#${String(p.bestPlacement)}`}
          testId="profile-best"
        />
        <Stat
          label="Season Completes"
          value={String(p.seasonCompletes)}
          testId="profile-season-completes"
        />
      </dl>
      <p className="sbr-muted" data-testid="profile-figures-rule">
        Counted from finished matches without bots.
      </p>
      <div className="sbr-row" data-testid="profile-badges">
        {p.badges.length === 0 ? (
          <LoadState status="empty">No badges yet.</LoadState>
        ) : (
          p.badges.map((b) => (
            <span key={b.id} className="sk-chip">
              {b.name} ×{b.count}
            </span>
          ))
        )}
      </div>
      <Corrections p={p} />
      <h2>Recent matches</h2>
      {p.recentMatches.length === 0 ? (
        <LoadState status="empty">No finished matches yet.</LoadState>
      ) : (
        <ol className="league-matches">
          {p.recentMatches.map((m) => (
            <RecentMatch key={m.code} m={m} />
          ))}
        </ol>
      )}
    </>
  );
}

// Corrections of the player's league points with the admin's reason (admin-area §4).
function Corrections({ p }: { readonly p: PlayerProfile }): ReactElement | null {
  if (p.corrections === undefined) return null;
  return (
    <>
      <h2>League point corrections</h2>
      <ul className="league-matches" data-testid="profile-corrections">
        {p.corrections.map((c) => (
          <li key={c.at} className="league-match">
            <strong>{pointsDelta(c.delta)}</strong> — {c.reason}
            <span className="sbr-muted"> · {new Date(c.at).toLocaleDateString()}</span>
          </li>
        ))}
      </ul>
    </>
  );
}

function Stat(props: {
  readonly label: string;
  readonly value: string;
  readonly testId: string;
}): ReactElement {
  return (
    <div>
      <dt>{props.label}</dt>
      <dd data-testid={props.testId}>{props.value}</dd>
    </div>
  );
}

// Why a match gave no league points, in plain words (the reason is the server's).
const LEAGUE_TEXT: Readonly<Record<LeagueOutcome, string>> = {
  counted: 'League points',
  switchOff: 'No league points: the leaderboard switch was off',
  bots: 'No league points: bots played',
  notVerified: 'No league points: e-mail address not confirmed',
  tooFewPlayers: 'No league points: too few verified players',
};

function RecentMatch({ m }: { readonly m: ProfileMatch }): ReactElement {
  return (
    <li
      className="league-match"
      data-testid={`profile-match-${m.code}`}
      data-league={m.league}
      data-place={m.place ?? ''}
    >
      <a href={hrefOf({ name: 'match', code: m.code })}>{m.title}</a>
      <span className="league-place">
        {m.place === null ? 'not placed' : `#${String(m.place)} of ${String(m.players)}`}
      </span>
      <span className={m.league === 'counted' ? 'league-note is-counted' : 'league-note'}>
        {LEAGUE_TEXT[m.league]}
      </span>
    </li>
  );
}
