/**
 * @file   apps/web/src/host/HostConsole.tsx
 * @module web/host
 * @brief  The host's console for one match: lobby, start, live draw control, results (05 §3).
 *
 * Responsibility: lobby: ./HostLobby; a match ended without result shows ../game/MatchCancelled
 *                 (D17). Running: current and recent numbers, Draw next (also Space; host draws
 *                 only, after the speed window, D10), timed/host switch, seconds (D8), "Start next
 *                 round" when the host must (D14) or "Start next round now" in a timed pause
 *                 (D21), round recap (../game/Interlude, D20), final's fresh start (D23), newest 3
 *                 event lines, standings (active first, grouped, bounded panel), prizes, abort
 *                 with a reason (./AbortMatch); fills the window on desktop; final placement on
 *                 top at the end; after a result the way back to a live shared call. Dev builds:
 *                 async "Jump ahead" (./JumpAhead, lazy). While a match runs and at its end a
 *                 wide page takes ./WideConsole instead. Every player shown has their figure
 *                 (../components/PlayerFigure, 2026-12-08).
 * Depends on:     react, ../bench/shown, ../playback (types), ../components/* (ScrollBox, PlayerFigure), ../game/* (useLanding:
 *                 the newest draw at its landing, 01 §6), ./AbortMatch,
 *                 ./HostDrawControls, ./HostLobby, ./JumpAhead (development only),
 *                 ./StartNextRound, ./WideConsole, ./host.css, ../shell/router,
 *                 ../shell/sharedCall, @seasonal/kit/react (useDockView)
 * Used by:        ../shell/AppShell, ../bench/mounts (HostConsoleBody)
 * Spec:           docs/spec/05-api-design.md §3; docs/spec/11-admin-panel.md §3.2; docs/spec/01-game-design.md §5
 */
import { lazy, Suspense, type ReactElement } from 'react';

import { useShownScreen } from '../bench/shown.js';
import { FinalNotice } from '../components/FinalNotice.js';
import { FinalPlacement } from '../components/FinalPlacement.js';
import { FiguresProvider } from '../components/PlayerFigure.js';
import { PrizeList } from '../components/Playback.js';
import { TestMark } from '../components/TestMark.js';
import { LoadState, ScrollBox, useDockView } from '@seasonal/kit/react';
import { Standings } from '../components/Standings.js';
import { currentRecap, Interlude } from '../game/Interlude.js';
import { BallAndNumbers } from '../game/MatchBody.js';
import { EndActions } from '../game/EndActions.js';
import { MatchCancelled } from '../game/MatchCancelled.js';
import '../game/arena.css';
import '../game/game.css';
import './host.css';
import { gameTypeName, progressText, rulesLine, runningBadge, statusName } from '../game/labels.js';
import { hrefOf } from '../shell/router.js';
import { ResultCallLink } from '../shell/sharedCall.js';
import { useLiveLanding, type BallFeed } from '../game/useLanding.js';
import { useLiveMatch, type LiveState } from '../game/useLiveMatch.js';
import type { PlaybackView } from '../playback.js';
import { HostDrawControls } from './HostDrawControls.js';
import { AbortMatch } from './AbortMatch.js';
import { HostLobby } from './HostLobby.js';
import { StartNextRound } from './StartNextRound.js';
import { WideConsole } from './WideConsole.js';

// Development only (time travel): a production build replaces import.meta.env.DEV with false
// and leaves the module out.
const JumpAhead = import.meta.env.DEV
  ? lazy(() => import('./JumpAhead.js').then((m) => ({ default: m.JumpAhead })))
  : null;

export function HostConsole({ code }: { readonly code: string }): ReactElement {
  const { live, error } = useLiveMatch(code);
  if (live === null) {
    return error === null ? (
      <LoadState status="loading" />
    ) : (
      <LoadState status="unavailable">{error}</LoadState>
    );
  }
  return <HostConsoleBody live={live} />;
}

// The screen of the console the recorder knows by name (../bench/mounts draws each from this component).
function screenName(
  live: LiveState,
  view: PlaybackView,
): 'hostLobby' | 'hostCancelled' | 'hostResult' | 'host' {
  if (live.match.status === 'lobby') return 'hostLobby';
  if (live.match.status === 'aborted') return 'hostCancelled';
  return view.finished ? 'hostResult' : 'host';
}

// What a loaded match shows the host: the live screen (./HostConsole) and the screen bench (../bench/mounts, from a
// recording) draw this same component, which offers the screen it shows to the played match's recorder.
export function HostConsoleBody({ live }: { readonly live: LiveState }): ReactElement {
  const wide = useDockView() === 'desktop';
  // The newest draw reaches everything but the ball when its ball has landed, as on a
  // player's screen (../game/useLanding, 01 §6).
  const { view, ball } = useLiveLanding(live);
  const hosting = live.match.youHost === true;
  useShownScreen(
    view === null || !hosting ? null : screenName(live, view),
    { live },
    live.view.players.map((p) => p.accountId),
  );
  if (view === null) return <LoadState status="loading" />;
  // Only the match's host gets controls (the server refuses everyone else as well).
  if (!hosting) return <NotYourMatch code={live.match.code} />;
  const playing = live.match.status === 'running';
  // Every player shown has their figure (../components/PlayerFigure, 2026-12-08).
  return (
    <FiguresProvider players={live.view.players}>
      {wide && (playing || live.match.status === 'finished') ? (
        <WideConsole live={live} view={view} ball={ball} tools={<DevJump live={live} />} />
      ) : (
        <NarrowConsole live={live} view={view} ball={ball} />
      )}
    </FiguresProvider>
  );
}

// The console on a narrow page, and in the lobby or after an abort on any page.
function NarrowConsole({
  live,
  view,
  ball,
}: {
  readonly live: LiveState;
  readonly view: PlaybackView;
  readonly ball: BallFeed;
}): ReactElement {
  return (
    // fit-window: while the match is open or runs the console fills the window below the top bar.
    <div
      className={`sbr-stack host-console${live.match.status === 'running' || live.match.status === 'lobby' ? ' fit-window' : ''}`}
      data-testid="host-console"
      data-seq={live.seq}
    >
      <ConsoleHead live={live} view={view} />
      {/* Under the title on desktop, below the console on a phone (host.css), as on the
          player's screen: a phone keeps Draw next in view when a season line wraps. */}
      <p className="sbr-muted host-rules">
        {gameTypeName(live.match.gameType)} · {rulesLine(live.match)}
      </p>
      {live.match.status === 'lobby' ? <HostLobby live={live} view={view} /> : null}
      {live.match.status === 'aborted' ? <MatchCancelled live={live} titled={false} /> : null}
      {live.match.status === 'running' || live.match.status === 'finished' ? (
        <HostLive live={live} view={view} ball={ball} />
      ) : null}
    </div>
  );
}

// Title, code, status and progress, and the running badge.
function ConsoleHead({
  live,
  view,
}: {
  readonly live: LiveState;
  readonly view: PlaybackView;
}): ReactElement {
  return (
    <header className="arena-head">
      <div>
        <h1>{live.match.title}</h1>
        <TestMark round={live.match.testRound} />
        <p className="sbr-muted">
          Code <strong data-testid="host-code">{live.match.code}</strong> ·{' '}
          <span data-testid="host-status" data-status={live.match.status}>
            {statusName(live.match)}
          </span>
          {live.match.status === 'running' || live.match.status === 'finished'
            ? ` · ${progressText(live, view)}`
            : null}
        </p>
        {/* In the header (the window-filling grid's auto row) in the lobby and while
            running alike, so the start does not remount it mid-jump. */}
        <DevJump live={live} />
      </div>
      {live.match.status === 'running' ? (
        <span className="sk-badge-live">{runningBadge(live.match.mode)}</span>
      ) : null}
    </header>
  );
}

// Development only: "Jump ahead" for an asynchronous match that has not ended.
function DevJump({ live }: { readonly live: LiveState }): ReactElement | null {
  if (JumpAhead === null || live.match.mode !== 'async' || ended(live)) return null;
  return (
    <Suspense fallback={null}>
      <JumpAhead code={live.match.code} />
    </Suspense>
  );
}

const ended = (live: LiveState): boolean =>
  live.match.status === 'finished' || live.match.status === 'aborted';

function HostLive({
  live,
  view,
  ball,
}: {
  readonly live: LiveState;
  readonly view: PlaybackView;
  readonly ball: BallFeed;
}): ReactElement {
  const result = live.view;
  const running = live.match.status === 'running';
  return (
    <div className="host-grid">
      {view.finished ? (
        <div className="sbr-stack host-end">
          <FinalPlacement result={result} view={view} />
          <EndActions host code={live.match.code} call />
        </div>
      ) : null}
      {/* Ball, drawn numbers and the newest lines beside the controls; the standings in
          a bounded panel beside both (host.css). */}
      {/* The arena's look, as on every other screen: without it the ball was amber for every letter
          and the numbers plain chips (played match of 2026-12-14). */}
      <section className="host-play arena-look">
        <BallAndNumbers result={result} view={view} ball={ball} match={live.match} />
      </section>
      <ScrollBox as="section" className="host-controls">
        <FinalNotice result={result} view={view} />
        <BetweenRounds live={live} view={view} />
        {running ? <HostDrawControls live={live} view={view} /> : null}
        {result.gameType === 'royale' ? null : <PrizeList result={result} view={view} />}
        {running ? <AbortMatch code={live.match.code} /> : null}
      </ScrollBox>
      {/* At the end the final placement replaces the live standings. */}
      <aside className="host-side">
        {view.finished ? null : <Standings result={result} view={view} />}
      </aside>
    </div>
  );
}

// Between royale rounds: ./StartNextRound and the recap of the round just played below it
// (D20).
function BetweenRounds({
  live,
  view,
}: {
  readonly live: LiveState;
  readonly view: PlaybackView;
}): ReactElement {
  const recap = currentRecap(live.view.recaps, view);
  return (
    <>
      <StartNextRound live={live} view={view} />
      {recap === null ? null : (
        <>
          <Interlude
            key={recap.roundIndex}
            recap={recap}
            pause={live.match.settings.roundPause}
            nextRoundAt={live.match.nextRoundAt}
            me={null}
          />
          <ResultCallLink />
        </>
      )}
    </>
  );
}

function NotYourMatch({ code }: { readonly code: string }): ReactElement {
  return (
    <section className="sk-panel sk-panel--bare sbr-stack" data-testid="not-your-match">
      <h1>Only the host can run this match</h1>
      <p className="sbr-muted">You are signed in with another account. You can watch the match.</p>
      <a className="sk-btn sk-btn--primary" href={hrefOf({ name: 'match', code })}>
        Watch the match
      </a>
    </section>
  );
}
