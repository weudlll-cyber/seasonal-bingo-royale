/**
 * @file   apps/web/src/game/MatchScreen.tsx
 * @module web/game
 * @brief  A live match for a player or spectator: waiting room, arena, final ranking (WP-12/13).
 *
 * Responsibility: fold the server's live view with the Test a match playback logic and show: the
 *                 lobby waiting room; the arena, filling the window on desktop during a round
 *                 (newest 3 event lines, cards via ./ArenaCards: own with taps, or for out players
 *                 and spectators the top 4 or one followed player, D24); above it ./ArenaNotice
 *                 (final placement, cut, final's fresh start, round recap, quiet hours, waiting
 *                 for host); on a phone's result the own place and own cards stand above that
 *                 final list (OwnResult); names link to profiles;
 *                 ./MatchCancelled (D17); async matches show "While you were away" on top
 *                 (./AwaySummary, 01 §11). A wide page takes the columns of ./WideArena
 *                 instead. The newest draw reaches everything but the ball when its ball has
 *                 landed (./useLanding, 01 §6). Every player shown has their figure
 *                 (../components/PlayerFigure, 2026-12-08). Remounted per code.
 * Depends on:     react, ../playback (types), ../components/* (ScrollBox, PlayerFigure), ./useLiveMatch,
 *                 ./useLanding, ./ArenaBall, ./ArenaCards, ./ArenaNotice, ./AwaySummary,
 *                 ./HostLink, ./LastNumbers, ./WaitingRoom, ./MatchCancelled,
 *                 ./WideArena, ./labels,
 *                 ./liveTypes (type), ../league/playerHref,
 *                 @seasonal/kit/react (useDockView), ./arena.css, ./game.css
 * Used by:        ../shell/AppShell; BallAndNumbers also by ../host/HostConsole
 * Spec:           docs/spec/01-game-design.md §3–§13; docs/spec/15-implementation-plan.md WP-12, WP-13
 */
import { useState, type ReactElement } from 'react';

import { inPlay, OwnerStatusFor } from '../components/OwnerArea.js';
import { PatternsPanel } from '../components/PatternsPanel.js';
import { FiguresProvider } from '../components/PlayerFigure.js';
import { PrizeList } from '../components/Playback.js';
import { RecentEvents } from '../components/RecentEvents.js';
import { TestMark } from '../components/TestMark.js';
import { LoadState, ScrollBox, useDockView, useScrollTabStop } from '@seasonal/kit/react';
import { Standings } from '../components/Standings.js';
import { playerHref } from '../league/playerHref.js';
import type { PlaybackView } from '../playback.js';
import { OwnCards, Watching } from './ArenaCards.js';
import { ArenaNotice } from './ArenaNotice.js';
import { AwaySummary, useAwaySummary } from './AwaySummary.js';
import { ArenaBall } from './ArenaBall.js';
import { HostLink } from './HostLink.js';
import { progressText, rulesLine, runningBadge } from './labels.js';
import { LastNumbers } from './LastNumbers.js';
import type { MatchSummary } from './liveTypes.js';
import { MatchCancelled } from './MatchCancelled.js';
import { useLiveLanding, type BallFeed } from './useLanding.js';
import { useLiveMatch, type LiveState } from './useLiveMatch.js';
import { WaitingRoom } from './WaitingRoom.js';
import { WideArena, type WideArenaProps } from './WideArena.js';
import './arena.css';
import './game.css';
import './arenaLook.css';

export function MatchScreen({ code }: { readonly code: string }): ReactElement {
  const { live, error, follow } = useLiveMatch(code);
  const wide = useDockView() === 'desktop';
  // An asynchronous match tells a returning player what happened (01 §11).
  const away = useAwaySummary(code, live?.match.mode === 'async' && live.match.status !== 'lobby');
  const [followed, setFollowed] = useState<string | null>(null);
  const choose = (name: string | null): void => {
    setFollowed(name);
    follow(name);
  };
  // The newest draw reaches the cards when its ball has landed (01 §6, ./useLanding).
  const { view, ball } = useLiveLanding(live);
  if (live === null || view === null) {
    return error === null ? (
      <LoadState status="loading" />
    ) : (
      <LoadState status="unavailable">{error}</LoadState>
    );
  }
  if (live.match.status === 'aborted') return <MatchCancelled live={live} />;
  const Screen = wide ? WideArena : Arena;
  // Every player shown on the screen has their figure (../components/PlayerFigure, 2026-12-08).
  return (
    <FiguresProvider players={live.view.players}>
      {live.match.status === 'lobby' ? (
        <WaitingRoom live={live} view={view} />
      ) : (
        <Screen
          live={live}
          view={view}
          ball={ball}
          followed={followed}
          follow={choose}
          away={away}
        />
      )}
    </FiguresProvider>
  );
}

interface CardsBoxProps {
  readonly live: LiveState;
  readonly view: PlaybackView;
  readonly watching: boolean;
  readonly followed: string | null;
  readonly choose: (name: string | null) => void;
}

// The cards' box: the player's own, or the watched ones. It scrolls where the game area is short
// (under the docked chat), so it is a named tab stop (WCAG 2.1.1).
function CardsBox({ live, view, watching, followed, choose }: CardsBoxProps): ReactElement {
  const stop = useScrollTabStop();
  return (
    <ScrollBox
      className="arena-cards"
      role="region"
      aria-label={watching ? 'Watched cards' : 'Your cards'}
      boxRef={stop}
    >
      {watching ? (
        <Watching
          live={live}
          view={view}
          followed={followed}
          onBack={() => {
            choose(null);
          }}
        />
      ) : (
        <OwnCards live={live} view={view} />
      )}
    </ScrollBox>
  );
}

// At the end of a match on a phone the player's own place, and their own cards while they were
// still in, stand above the final list, so they are seen without scrolling past the whole list
// (owner answer of 2026-12-15). Watched cards (a player who was out) stay below it.
function OwnResult(props: WideArenaProps & { readonly watching: boolean }): ReactElement | null {
  const { live, view, followed, follow: choose, watching } = props;
  const owner = view.owners[0];
  if (owner === undefined) return null;
  return (
    <div className="arena-own">
      <OwnerStatusFor result={live.view} view={view} owner={owner} />
      {watching ? null : (
        <CardsBox live={live} view={view} watching={false} followed={followed} choose={choose} />
      )}
    </div>
  );
}

function Arena(props: WideArenaProps): ReactElement {
  const { live, view, ball, followed, follow: choose, away } = props;
  const result = live.view;
  const owner = view.owners[0];
  // A player out (after the round of their cut) or a spectator watches the top 4 (D24).
  const watching = owner === undefined || !inPlay(owner, view);
  const ownFirst = view.finished && owner !== undefined;
  return (
    // data-seq: the server's event number this screen shows (the play-through compares it).
    // fit-window: during a round the arena fills the window below the top bar (shell.css).
    <div className="arena arena-look fit-window" data-testid="arena" data-seq={live.seq}>
      <ArenaHeader live={live} view={view} />
      {/* Under the title on desktop, below the play area on a phone (arena.css). */}
      <p className="sbr-muted arena-rules">{rulesLine(live.match)}</p>
      <AwaySummary away={away} />
      {ownFirst ? <OwnResult {...props} watching={watching} /> : null}
      <ArenaNotice live={live} view={view} />
      <div className="arena-grid">
        {/* Ball, drawn numbers, the newest lines and the whole card (or the watched cards)
            in view at once (arena.css). */}
        <section className="arena-play">
          <BallAndNumbers result={result} view={view} ball={ball} match={live.match} />
          {ownFirst && !watching ? null : (
            <CardsBox
              live={live}
              view={view}
              watching={watching}
              followed={followed}
              choose={choose}
            />
          )}
        </section>
        {/* Where the window is short the column scrolls as a whole and says so. */}
        <ScrollBox as="aside" className="arena-side">
          {owner !== undefined && !ownFirst ? (
            <OwnerStatusFor result={result} view={view} owner={owner} />
          ) : null}
          {result.gameType === 'royale' ? <PatternsPanel result={result} view={view} /> : null}
          {result.gameType === 'royale' ? null : <PrizeList result={result} view={view} />}
          {/* At the end the final placement above replaces the live standings. */}
          {view.finished ? null : (
            <Standings
              result={result}
              view={view}
              onFollow={watching ? choose : undefined}
              profileHref={playerHref}
              showMoves
            />
          )}
        </ScrollBox>
      </div>
    </div>
  );
}

// The current number, the drawn numbers and the newest event lines (the whole log one
// click away); the host's narrow console shows the same.
export function BallAndNumbers({
  result,
  view,
  ball,
  match,
}: {
  readonly result: LiveState['view'];
  readonly view: PlaybackView;
  // The ball's draws, the newest one while it is on its way, and how it arrives (./useLanding).
  readonly ball: BallFeed;
  // The match, for the arena's ball machine.
  readonly match: Pick<MatchSummary, 'settings' | 'mode'>;
}): ReactElement {
  // Automatic marking (asynchronous matches, 01 §6, §11) has no taps: no speed window.
  const tapping = result.markingMode !== 'auto';
  return (
    <>
      <div className="arena-ball">
        <ArenaBall
          match={match}
          ball={ball}
          speedWindowMs={result.speedWindowMs}
          showWindow={tapping}
          roundOver={view.roundOver}
          finished={view.finished}
        />
      </div>
      <div className="arena-ticker">
        {/* The big spot takes the next ball at once, so the row takes the one before it. */}
        <LastNumbers
          draws={view.drawsSoFar}
          speedWindowMs={result.speedWindowMs}
          showWindow={tapping && !view.finished}
          paused={view.roundOver && !view.finished}
          onTheWay={!ball.arrival.landed}
        />
      </div>
      <div className="arena-events">
        <RecentEvents banners={view.banners} />
      </div>
    </>
  );
}

// Title, progress (stage, round, draw), host link and LIVE; the rules line follows it.
function ArenaHeader({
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
        <p className="sbr-muted" data-testid="arena-progress">
          {progressText(live, view)}
        </p>
      </div>
      <div className="sbr-row">
        {/* Its own box: on a phone it stands on a line under the title (./arena.css). */}
        <span className="arena-head__host">
          <HostLink match={live.match} />
        </span>
        {live.match.status === 'running' ? (
          <span className="sk-badge-live">{runningBadge(live.match.mode)}</span>
        ) : null}
      </div>
    </header>
  );
}
