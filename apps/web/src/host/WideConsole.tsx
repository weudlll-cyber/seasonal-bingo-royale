/**
 * @file   apps/web/src/host/WideConsole.tsx
 * @module web/host
 * @brief  The host's console on a wide page while a match runs and at its end (owner decisions of
 *         2026-11-28).
 *
 * Responsibility: the match screens' head row (../game/MatchHead) with the code and status,
 *                 and columns by the match's moment: in a round (the arena look: no panels, the
 *                 drawing machine with the current ball, the speed-window bar and the last
 *                 numbers), "Patterns reached" (./HostPatterns, owner decision of 2026-12-07)
 *                 and the log's link; the draw controls and abort; the standings. Between
 *                 rounds, "Start next round" over the draw controls and abort in a column of
 *                 their own, so nothing covers them; the notices and the recap; the standings.
 *                 At the end the placement's list with its explanation and buttons under it,
 *                 and the prizes and the log's link. Where the columns cannot hold their parts,
 *                 the kit's fit scales the screen (owner decision of 2026-11-30).
 * Depends on:     react, @seasonal/kit/react (useFitScale), ../components/*, ../game/*, ../playback (types), ../shell/sharedCall,
 *                 ./AbortMatch, ./HostDrawControls, ./HostPatterns, ./StartNextRound
 * Used by:        ./HostConsole
 * Spec:           docs/spec/05-api-design.md §3; docs/spec/01-game-design.md §13;
 *                 docs/concepts/fit-audit.md §12
 */
import { useFitScale } from '@seasonal/kit/react';
import type { CSSProperties, ReactElement, ReactNode } from 'react';

import { FinalNotice } from '../components/FinalNotice.js';
import { FinalPlacement } from '../components/FinalPlacement.js';
import { MatchLogLink } from '../components/MatchLogLink.js';
import { PrizeList } from '../components/Playback.js';
import { Standings } from '../components/Standings.js';
import { ResultSide } from '../game/ResultSide.js';
import { fitSignature } from '../game/fitSignature.js';
import { currentRecap, Interlude } from '../game/Interlude.js';
import { gameTypeName, progressText, rulesLine, statusName } from '../game/labels.js';
import { MatchHead } from '../game/MatchHead.js';
import type { BallFeed } from '../game/useLanding.js';
import type { LiveState } from '../game/useLiveMatch.js';
import { WideBall } from '../game/WideBall.js';
import type { PlaybackView } from '../playback.js';
import { ResultCallLink } from '../shell/sharedCall.js';
import { AbortMatch } from './AbortMatch.js';
import { HostDrawControls } from './HostDrawControls.js';
import { HostPatterns } from './HostPatterns.js';
import { StartNextRound } from './StartNextRound.js';

interface Seen {
  readonly live: LiveState;
  readonly view: PlaybackView;
}

// The console's moment, and what its fit is told of it: the wait for the next round can stand
// before the recap has arrived, which then fills the middle column.
function momentOf({ live, view }: Seen): {
  readonly moment: 'round' | 'pause' | 'result';
  readonly shown: string;
} {
  const recap = currentRecap(live.view.recaps, view) !== null;
  const between =
    view.roundOver && (live.match.waitingForHost || live.match.nextRoundAt !== null || recap);
  const moment = view.finished ? 'result' : between ? 'pause' : 'round';
  return { moment, shown: `${moment} ${String(recap)}` };
}

export function WideConsole({
  live,
  view,
  ball,
  tools,
}: Seen & { readonly ball: BallFeed; readonly tools?: ReactNode }): ReactElement {
  const { moment, shown } = momentOf({ live, view });
  // Fitted again whenever what stands on the screen may have changed. The console measures its own
  // box (self), as the arena does (../game/WideArena): standalone, the box around it neither clips
  // nor scrolls, so the kit measured against the page, did not see the console's overflow behind
  // the page's padding and kept 1.5 (played match of 2026-12-13: "Patterns reached" made the page
  // scroll). Kit v0.60.2 settles a fit whose result changes its own box.
  // The signature follows the landed view, not the server's seq (../game/fitSignature).
  const fitted = useFitScale<HTMLDivElement>('bingo', fitSignature(view, shown), true, {
    afterFonts: true,
  });
  return (
    <div
      ref={fitted}
      className="host-console arena-look wide fit-window"
      data-sk-game="bingo"
      data-testid="host-console"
      data-seq={live.seq}
    >
      <MatchHead
        live={live}
        view={view}
        progress={<Progress live={live} view={view} />}
        rules={`${gameTypeName(live.match.gameType)} · ${rulesLine(live.match)}`}
        actions={tools}
        ofHost
      />
      <div className={`wide-grid wide-console wide-console--${moment}`}>
        {moment === 'result' ? <Ended live={live} view={view} /> : null}
        {moment === 'round' ? <Round live={live} view={view} ball={ball} /> : null}
        {moment === 'pause' ? <Pause live={live} view={view} /> : null}
        {moment === 'result' ? null : (
          <aside className="wide-col wide-right host-side">
            {/* Stands in for the column in the kit's fit, as on the arena (../game/WideArena,
                Right): where the standings push it out of the window, the fit sees the width. */}
            <span className="fit-gauge" data-sk-fit-fixed aria-hidden="true" />
            <Standings result={live.view} view={view} />
            {/* The log link (and between rounds the call link) stands under the standings, whose
                list takes what is left, so the other columns hold their parts whole (owner
                decision of 2026-12-10). */}
            <div className="wide-links">
              {moment === 'pause' ? <ResultCallLink /> : null}
              <MatchLogLink banners={view.banners} />
            </div>
          </aside>
        )}
      </div>
    </div>
  );
}

// The match's code, status and progress in the head's line.
function Progress({ live, view }: Seen): ReactElement {
  return (
    <>
      Code <strong data-testid="host-code">{live.match.code}</strong> ·{' '}
      <span data-testid="host-status" data-status={live.match.status}>
        {statusName(live.match)}
      </span>
      {` · ${progressText(live, view)}`}
    </>
  );
}

// The draw controls and abort of a running match.
function Controls({ live, view }: Seen): ReactElement | null {
  if (live.match.status !== 'running') return null;
  return (
    <>
      <HostDrawControls live={live} view={view} />
      <AbortMatch code={live.match.code} />
    </>
  );
}

function Prizes({ live, view, least }: Seen & { readonly least?: number }): ReactElement | null {
  if (live.view.gameType === 'royale') return null;
  return <PrizeList result={live.view} view={view} least={least} />;
}

function Round({ live, view, ball }: Seen & { readonly ball: BallFeed }): ReactElement {
  // The machine gets smaller for each pattern beyond five, as on a player's screen (../game/arenaLook.css).
  const patterns = live.view.stagePlan[view.roundStage]?.activePatterns.length ?? 0;
  return (
    <>
      <section
        className="wide-col wide-left host-play"
        aria-label="The draw"
        style={{ '--patterns': patterns } as CSSProperties}
        data-sk-fit-fixed
      >
        <WideBall
          result={live.view}
          view={view}
          ball={ball}
          tapping={live.view.markingMode !== 'auto'}
          match={live.match}
        />
        {/* The round's patterns as a compact list: who reached each first, and on which draw;
            where a player's screen has "Patterns this round", so the controls keep their column. */}
        {live.view.gameType === 'royale' ? <HostPatterns result={live.view} view={view} /> : null}
        <Prizes live={live} view={view} />
      </section>
      <section className="wide-col wide-mid host-controls" data-sk-fit-fixed>
        <FinalNotice result={live.view} view={view} strip />
        <Controls live={live} view={view} />
      </section>
    </>
  );
}

function Pause({ live, view }: Seen): ReactElement {
  const recap = currentRecap(live.view.recaps, view);
  return (
    <>
      <section className="wide-col wide-left host-controls" data-sk-fit-fixed>
        <StartNextRound live={live} view={view} />
        <Controls live={live} view={view} />
      </section>
      <section className="wide-col wide-mid" aria-label="Round news" data-sk-fit-fixed>
        <FinalNotice result={live.view} view={view} strip />
        {recap === null ? null : (
          <Interlude
            key={recap.roundIndex}
            recap={recap}
            pause={live.match.settings.roundPause}
            nextRoundAt={live.match.nextRoundAt}
            me={null}
            compact
          />
        )}
      </section>
    </>
  );
}

function Ended({ live, view }: Seen): ReactElement {
  return (
    <>
      <section className="wide-col wide-left host-end" data-sk-fit-fixed>
        <FinalPlacement result={live.view} view={view} wide ruleApart />
      </section>
      <section className="wide-col wide-mid" data-sk-fit-fixed>
        {/* One row at least: the rules line and the buttons under it must stay whole. */}
        <Prizes live={live} view={view} least={1} />
        {/* The console has no own card: the rules line and the buttons stand here (../game/ResultSide). */}
        <ResultSide gameType={live.view.gameType} host code={live.match.code} />
        <MatchLogLink banners={view.banners} />
      </section>
    </>
  );
}
