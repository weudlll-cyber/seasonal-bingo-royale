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
import { ScrollBox, useFitScale } from '@seasonal/kit/react';
import type { CSSProperties, ReactElement, ReactNode } from 'react';

import { FinalNotice } from '../components/FinalNotice.js';
import { FinalPlacement } from '../components/FinalPlacement.js';
import { MatchLogLink } from '../components/MatchLogLink.js';
import { PrizeList } from '../components/Playback.js';
import { Standings } from '../components/Standings.js';
import { EndActions } from '../game/EndActions.js';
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

export function WideConsole({
  live,
  view,
  ball,
  tools,
}: Seen & { readonly ball: BallFeed; readonly tools?: ReactNode }): ReactElement {
  const between =
    view.roundOver &&
    (live.match.waitingForHost ||
      live.match.nextRoundAt !== null ||
      currentRecap(live.view.recaps, view) !== null);
  const moment = view.finished ? 'result' : between ? 'pause' : 'round';
  // Fitted again whenever what stands on the screen may have changed. The console is its own box
  // (self): measured against the docked box it left the standalone host console unresponsive
  // (kit finding, docs/concepts/kit-adoption.md section 27, point 5).
  const fitted = useFitScale<HTMLDivElement>('bingo', `${String(live.seq)} ${moment}`, true, {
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
        progress={
          <>
            Code <strong data-testid="host-code">{live.match.code}</strong> ·{' '}
            <span data-testid="host-status" data-status={live.match.status}>
              {statusName(live.match)}
            </span>
            {` · ${progressText(live, view)}`}
          </>
        }
        rules={`${gameTypeName(live.match.gameType)} · ${rulesLine(live.match)}`}
        actions={tools}
      />
      <div className={`wide-grid wide-console wide-console--${moment}`}>
        {moment === 'result' ? <Ended live={live} view={view} /> : null}
        {moment === 'round' ? <Round live={live} view={view} ball={ball} /> : null}
        {moment === 'pause' ? <Pause live={live} view={view} /> : null}
        {moment === 'result' ? null : (
          <aside className="wide-col wide-right host-side">
            <Standings result={live.view} view={view} />
          </aside>
        )}
      </div>
    </div>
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

function Prizes({ live, view }: Seen): ReactElement | null {
  return live.view.gameType === 'royale' ? null : <PrizeList result={live.view} view={view} />;
}

function Round({ live, view, ball }: Seen & { readonly ball: BallFeed }): ReactElement {
  // The machine gets smaller for each pattern beyond five, as on a player's screen (../game/arenaLook.css).
  const patterns = live.view.stagePlan[view.roundStage]?.activePatterns.length ?? 0;
  return (
    <>
      {/* A column that can scroll at a low window is a focusable region (axe). */}
      <ScrollBox
        className="wide-col wide-left host-play"
        role="region"
        aria-label="The draw"
        tabIndex={0}
        style={{ '--patterns': patterns } as CSSProperties}
        data-sk-fit-fixed
      >
        <WideBall
          result={live.view}
          view={view}
          ball={ball}
          tapping={live.view.markingMode !== 'auto'}
          last={10}
          match={live.match}
        />
        {/* The round's patterns as a compact list: who reached each first, and on which draw;
            where a player's screen has "Patterns this round", so the controls keep their column. */}
        {live.view.gameType === 'royale' ? <HostPatterns result={live.view} view={view} /> : null}
        <Prizes live={live} view={view} />
        <MatchLogLink banners={view.banners} />
      </ScrollBox>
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
      <ScrollBox
        className="wide-col wide-mid"
        role="region"
        aria-label="Round news"
        tabIndex={0}
        data-sk-fit-fixed
      >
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
        <div className="wide-links">
          <ResultCallLink />
          <MatchLogLink banners={view.banners} />
        </div>
      </ScrollBox>
    </>
  );
}

function Ended({ live, view }: Seen): ReactElement {
  return (
    <>
      <section className="wide-col wide-left host-end">
        <FinalPlacement result={live.view} view={view} wide />
        <EndActions host code={live.match.code} call />
      </section>
      <section className="wide-col wide-mid" data-sk-fit-fixed>
        <Prizes live={live} view={view} />
        <MatchLogLink banners={view.banners} />
      </section>
    </>
  );
}
