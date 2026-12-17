/**
 * @file   apps/web/src/game/WideArena.tsx
 * @module web/game
 * @brief  A live match for a player or spectator on a wide page: three columns under one head
 *         row (owner decisions of 2026-11-28).
 *
 * Responsibility: the head row (./MatchHead) with "Host console", and by the match's moment:
 *                 in a round, the ball, the newest numbers, the patterns (or prizes) and the
 *                 log's link at the left, the cards in the middle (a player still in: their
 *                 own; others: the watched ones), and at the right a player's short status
 *                 over the standings; between rounds, the notice strips and the recap at the
 *                 left, the cards, the standings; at the end the placement's list, the result
 *                 card (./ResultCard: the own card of the last round, or the winner's) and the
 *                 status with the patterns. Where the columns cannot hold their
 *                 parts, the kit's fit scales the screen (owner decision of 2026-11-30); the
 *                 parts that must fit are marked, the long lists are not. Nothing is computed
 *                 here.
 * Depends on:     react, @seasonal/kit/react (useFitScale), ../components/*, ../league/playerHref, ../playback (types),
 *                 ../shell/sharedCall, ./ArenaCards, ./AwaySummary, ./EndActions, ./HostLink,
 *                 ./Interlude, ./MatchHead, ./fitSignature, ./Registration (whenText), ./ResultCard, ./WideBall, ./labels,
 *                 ./useLanding (type), ./useLiveMatch (types), ./wide.css
 * Used by:        ./MatchScreen
 * Spec:           docs/spec/01-game-design.md §13; docs/concepts/fit-audit.md §12
 */
import { useFitScale } from '@seasonal/kit/react';
import type { CSSProperties, ReactElement } from 'react';

import { CutScreen } from '../components/CutScreen.js';
import { FinalNotice } from '../components/FinalNotice.js';
import { FinalPlacement } from '../components/FinalPlacement.js';
import { MatchLogLink } from '../components/MatchLogLink.js';
import { inPlay, OwnerStatusFor } from '../components/OwnerArea.js';
import { PatternsPanel } from '../components/PatternsPanel.js';
import { PrizeList } from '../components/Playback.js';
import { Standings } from '../components/Standings.js';
import { playerHref } from '../league/playerHref.js';
import type { PlaybackView } from '../playback.js';
import { ResultCallLink } from '../shell/sharedCall.js';
import { OwnCards, Watching } from './ArenaCards.js';
import { AwaySummary, type AwayState } from './AwaySummary.js';
import { EndActions } from './EndActions.js';
import { ResultSide } from './ResultSide.js';
import { HostLink } from './HostLink.js';
import { currentRecap, Interlude } from './Interlude.js';
import { fitSignature } from './fitSignature.js';
import { progressText } from './labels.js';
import { MatchHead } from './MatchHead.js';
import { whenText } from './Registration.js';
import { ResultCard, winnerWithCard } from './ResultCard.js';
import type { LiveState } from './useLiveMatch.js';
import type { BallFeed } from './useLanding.js';
import { WideBall } from './WideBall.js';
import './wide.css';
import './arenaLook.css';

export interface WideArenaProps {
  readonly live: LiveState;
  readonly view: PlaybackView;
  // The ball's draws, the newest one while it is on its way, and how it arrives (./useLanding).
  readonly ball: BallFeed;
  // The player this watching screen follows, and the choice of one (D24).
  readonly followed: string | null;
  readonly follow: (name: string | null) => void;
  // "While you were away" of an asynchronous match (./AwaySummary).
  readonly away: AwayState;
}

// What every column reads.
interface Seen extends WideArenaProps {
  readonly owner: PlaybackView['owners'][number] | undefined;
  readonly watching: boolean;
}

export function WideArena(props: WideArenaProps): ReactElement {
  const { live, view } = props;
  const owner = view.owners[0];
  // A player out (after the round of their cut) or a spectator watches (D24).
  const watching = owner === undefined || !inPlay(owner, view);
  const seen: Seen = { ...props, owner, watching };
  const moment = view.finished
    ? 'result'
    : currentRecap(live.view.recaps, view) === null
      ? 'round'
      : 'pause';
  const withCard = moment !== 'result' || hasResultCard(seen);
  // Fitted again whenever what stands on the screen may have changed; it grows up to the kit's
  // ceiling like every screen (K158), the columns following the content (./wideBase.css). The fit
  // measures the arena itself (`self`): against the docked box it does not see a column's content
  // past the column, and a grown pattern list scrolled the page (docs/concepts/kit-adoption.md §34).
  const fitted = useFitScale<HTMLDivElement>(
    'bingo',
    fitSignature(view, `${moment} ${props.followed ?? ''} ${String(props.away[0] === null)}`),
    true,
    { afterFonts: true },
  );
  return (
    // data-seq: the server's event number this screen shows (the play-through compares it).
    <div
      ref={fitted}
      className="arena arena-look wide fit-window"
      data-sk-game="bingo"
      data-testid="arena"
      data-seq={live.seq}
    >
      <MatchHead
        live={live}
        view={view}
        progress={<span data-testid="arena-progress">{progressText(live, view)}</span>}
        actions={<HostLink match={live.match} />}
      />
      <AwaySummary away={props.away} />
      <div className={`wide-grid wide-grid--${moment}${withCard ? '' : ' is-cardless'}`}>
        {moment === 'result' ? <ResultColumns {...seen} /> : null}
        {moment === 'round' ? <RoundLeft {...seen} /> : null}
        {moment === 'pause' ? <PauseLeft {...seen} /> : null}
        {moment === 'result' ? null : (
          <>
            <Cards {...seen} />
            <Right {...seen} status={moment === 'round' && !watching} call={moment === 'pause'} />
          </>
        )}
      </div>
    </div>
  );
}

// The prizes a player's result keeps in sight however tight the screen.
const RESULT_PRIZES = 3;

// The patterns of a royale round, the prizes of a classic one.
function Goals({ live, view, least }: Seen & { readonly least?: number }): ReactElement {
  const result = live.view;
  return result.gameType === 'royale' ? (
    <PatternsPanel result={result} view={view} />
  ) : (
    <PrizeList result={result} view={view} least={least} />
  );
}

// The final's fresh start and the quiet hours of an asynchronous match.
function Notices({ live, view }: Seen): ReactElement {
  return (
    <>
      <FinalNotice result={live.view} view={view} strip />
      {live.match.quietUntil !== null ? (
        <p className="notice-strip sk-panel" role="status" data-testid="quiet-hours">
          Quiet hours — the next number comes {whenText(live.match.quietUntil, Date.now())}.
        </p>
      ) : null}
    </>
  );
}

function RoundLeft(seen: Seen): ReactElement {
  const { live, view, watching } = seen;
  const tapping = !watching && live.view.markingMode !== 'auto';
  // The column never scrolls (owner decision of 2026-12-10: only a ranked list does): the machine
  // gets smaller by the room each pattern beyond five takes (./arenaLook.css, owner decision of
  // 2026-12-06), and the kit's fit does the rest.
  const patterns = live.view.stagePlan[view.roundStage]?.activePatterns.length ?? 0;
  return (
    <section
      className="wide-col wide-left"
      aria-label="The draw"
      style={{ '--patterns': patterns } as CSSProperties}
      data-sk-fit-fixed
    >
      <Notices {...seen} />
      <WideBall
        result={live.view}
        view={view}
        tapping={tapping}
        ball={seen.ball}
        match={live.match}
      />
      <Goals {...seen} />
    </section>
  );
}

function PauseLeft(seen: Seen): ReactElement | null {
  const { live, view } = seen;
  const recap = currentRecap(live.view.recaps, view);
  if (recap === null) return null;
  return (
    <section className="wide-col wide-left" aria-label="Round news" data-sk-fit-fixed>
      {/* The cut's outcome stays until the next round starts. */}
      <CutScreen cut={view.lastCut} strip />
      <Notices {...seen} />
      <Interlude
        key={recap.roundIndex}
        recap={recap}
        pause={live.match.settings.roundPause}
        nextRoundAt={live.match.nextRoundAt}
        me={live.me}
        compact
      />
    </section>
  );
}

function Cards({ live, view, watching, followed, follow }: Seen): ReactElement {
  return (
    <section
      className="wide-col wide-mid arena-cards"
      aria-label={watching ? 'Watched cards' : 'Your cards'}
      data-sk-fit-fixed
    >
      {watching ? (
        <Watching
          live={live}
          view={view}
          followed={followed}
          onBack={() => {
            follow(null);
          }}
        />
      ) : (
        <OwnCards live={live} view={view} />
      )}
    </section>
  );
}

// The standings over the column's height, under a player's short status in a round. The column is
// no fixed part of the kit's fit itself (its list scrolls by design, and the fit counts what a
// scrolling box inside a part hides as the part's own height), so a gauge as wide as the column
// and no higher than a line stands in for it: where the standings push the column out of the
// window, the fit sees the width and settles smaller (kit finding in docs/concepts/kit-adoption.md §26).
function Right(seen: Seen & { readonly status: boolean; readonly call: boolean }): ReactElement {
  const { live, view, owner, watching, follow, status, call } = seen;
  return (
    <aside className="wide-col wide-right">
      <span className="fit-gauge" data-sk-fit-fixed aria-hidden="true" />
      {status && owner !== undefined ? (
        <OwnerStatusFor result={live.view} view={view} owner={owner} short />
      ) : null}
      <Standings
        result={live.view}
        view={view}
        onFollow={watching ? follow : undefined}
        profileHref={playerHref}
        showMoves
      />
      {/* The log link (and between rounds the call link) stands under the standings, whose list
          takes what is left: the left column holds the machine, the patterns and the recap whole
          (owner decision of 2026-12-10: nothing is cut, nothing scrolls but the ranked list). */}
      <div className="wide-links">
        {call ? <ResultCallLink /> : null}
        <MatchLogLink banners={view.banners} />
      </div>
    </aside>
  );
}

// The result has a card to show: the viewer's own, or the winner's.
const hasResultCard = ({ live, view, owner }: Seen): boolean =>
  owner !== undefined || winnerWithCard(live, view) !== undefined;

// At the end: the placement's list, the result card (own or winner's), the status with the
// patterns.
function ResultColumns(seen: Seen): ReactElement {
  const { live, view, owner } = seen;
  return (
    <>
      {/* A fixed part of the fit: it counts the list's floor (./wideFloors.css). */}
      <section className="wide-col wide-left" data-sk-fit-fixed>
        <FinalPlacement
          result={live.view}
          view={view}
          profileHref={playerHref}
          wide
          ruleApart={owner === undefined}
        />
      </section>
      {!hasResultCard(seen) ? null : (
        <section className="wide-col wide-mid arena-cards" aria-label="Cards" data-sk-fit-fixed>
          <ResultCard live={live} view={view} />
        </section>
      )}
      <aside className="wide-col wide-right" data-sk-fit-fixed>
        {owner === undefined ? null : (
          <OwnerStatusFor result={live.view} view={view} owner={owner} short />
        )}
        <Goals {...seen} least={RESULT_PRIZES} />
        {/* The buttons stand here for every viewer; a viewer without a card has the rules line
            with them, a player keeps it under the list (./ResultSide). */}
        {owner === undefined ? (
          <ResultSide gameType={live.view.gameType} host={false} code={live.match.code} />
        ) : (
          <EndActions host={false} code={live.match.code} call />
        )}
        <MatchLogLink banners={view.banners} />
      </aside>
    </>
  );
}
