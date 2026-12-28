/**
 * @file   apps/web/src/components/Standings.tsx
 * @module web
 * @brief  Live standings: the top rows (20 unless changed) plus the owner's own, grouped (WP-08, D23).
 *
 * Responsibility: the current ranking (players still in first, ./standingsOrder) as rows: rank,
 *                 name, season icons (royale), points; the owner's row highlighted (`data-sk-own`,
 *                 which the kit's scroll box holds at the list's edge while it is out of view);
 *                 eliminated dimmed
 *                 with "out". Royale groups: "Still in" and "Out of the match"; in the final "In
 *                 the final" and "Out of the match", each out row with the cut and points then
 *                 (from the server); order and rule as 01 §7.5. The list scrolls on its own: a
 *                 named tab stop (WCAG 2.1.1). With `onFollow` (out player or spectator, D24)
 *                 names of players still in are buttons, else links to profiles (`profileHref`).
 *                 With `showMoves` a row that moved up since the draw before wears a "▲"
 *                 (./useRankMoves). The panel tells the stylesheet the least widths of a name and
 *                 of the points (`--name-floor`, `--note-floor`, from all players): which names
 *                 and figures are listed changes from draw to draw, the column must not.
 *                 The panel keeps at least 3 rows whole in sight (the kit's useLeastRows, owner
 *                 decision of 2026-11-28).
 * Depends on:     react, @seasonal/kit/react (ScrollBox, useLeastRows, useScrollTabStop), ./RankRow, ./useRankMoves,
 *                 ../playback, ../shell/session (useScreens), ../types, ./matchSide.css
 * Used by:        ./Playback, ../game/MatchScreen, ../host/HostConsole
 * Spec:           docs/spec/01-game-design.md §7.5, §13 (D23, D24), docs/spec/15-implementation-plan.md WP-08
 */
import type { CSSProperties, ReactElement, ReactNode } from 'react';

import { CountUp } from './CountUp.js';
import { GroupLabel, noteFloor, RankRow, type ProfileHref } from './RankRow.js';
import { useRankMoves } from './useRankMoves.js';
import type { PlaybackView, PlayerView } from '../playback.js';
import type { QuickTestResult } from '../types.js';
import './matchSide.css';
import { useScreens } from '../shell/session.js';
import { ScrollBox, useLeastRows, useScrollTabStop } from '@seasonal/kit/react';

interface StandingsProps {
  readonly result: QuickTestResult;
  readonly view: PlaybackView;
  // A watcher follows a player still in (D24).
  readonly onFollow?: ((accountId: string) => void) | undefined;
  // Names link to profiles (the live match screen).
  readonly profileHref?: ProfileHref | undefined;
  // Mark the rows that moved up since the draw before (the player's and spectator's screens).
  readonly showMoves?: boolean;
}

// The standings never show fewer rows than this (owner decision of 2026-11-28).
const LEAST_ROWS = 3;

export function Standings(props: StandingsProps): ReactElement {
  const { result, view, onFollow, profileHref, showMoves = false } = props;
  const royale = result.gameType === 'royale';
  const moved = useRankMoves(
    view.standings.map((p) => p.accountId),
    view.drawsSoFar.length,
  );
  const final = royale && result.stagePlan[view.currentStage]?.kind === 'final';
  const rows = useScreens().standingsRows;
  const shown = view.standings.filter((p, i) => i < rows || p.isOwner);
  const firstOut = shown.findIndex((p) => p.eliminated);
  const panel = useLeastRows(LEAST_ROWS);
  const stop = useScrollTabStop();
  const row = (player: PlayerView) => (
    <PlayerRow
      key={player.accountId}
      rank={view.standings.indexOf(player) + 1}
      player={player}
      showSeasons={royale}
      outNote={final}
      onFollow={onFollow}
      href={profileHref?.(player.accountId) ?? null}
      moved={showMoves ? moved.has(player.accountId) : undefined}
    />
  );
  return (
    <section
      ref={panel}
      className="sk-panel sk-panel--bare standings-panel"
      data-testid="standings-panel"
      style={rowFloors(view.standings)}
    >
      <h3 className="sk-caption">Standings</h3>
      {/* The rows scroll inside the panel: a list with a name, and a tab stop while it scrolls
          (the kit's), so a keyboard can scroll it (WCAG 2.1.1); a region role would take the rows
          out of the list. */}
      <ScrollBox
        as="ol"
        className="rank-list sk-dense-list"
        data-testid="standings"
        aria-label="Standings rows"
        boxRef={stop}
      >
        {royale && firstOut !== 0 ? (
          <GroupLabel key="in" text={final ? 'In the final' : 'Still in'} />
        ) : null}
        {shown.map((player, i) => [
          i === firstOut ? <GroupLabel key="out" text="Out of the match" divider /> : null,
          row(player),
        ])}
      </ScrollBox>
    </section>
  );
}

// A letter's room in em: the demo match's names take 0.57 a letter.
const EM_PER_LETTER = 0.6;

// The least widths of a name (the wide screens' standings, ../game/widePanels.css) and of the
// points (./results.css), from all players: the longest name and the highest points.
function rowFloors(players: readonly PlayerView[]): CSSProperties {
  const longest = Math.max(0, ...players.map((p) => p.accountId.length));
  return {
    '--name-floor': `${(longest * EM_PER_LETTER).toFixed(1)}em`,
    '--note-floor': noteFloor(players.map((p) => p.points)),
  } as CSSProperties;
}

interface RowProps {
  readonly rank: number;
  readonly player: PlayerView;
  readonly showSeasons: boolean;
  // In the final an out row says when the player went out and with how many points.
  readonly outNote: boolean;
  readonly onFollow: StandingsProps['onFollow'];
  readonly href: string | null;
  readonly moved: boolean | undefined;
}

// The row's note and whether it already says "out": in the final an out row names its cut and
// points.
function rowNote(
  player: PlayerView,
  noted: boolean,
): { readonly note: ReactNode; readonly outNoted: boolean } {
  if (noted) {
    const points = player.outPoints ?? player.points;
    return {
      note: `out in cut ${String(player.eliminatedCut)} · ${String(points)} pts`,
      outNoted: true,
    };
  }
  return {
    note: (
      <>
        <CountUp value={player.points} /> pts
      </>
    ),
    outNoted: false,
  };
}

function PlayerRow(props: RowProps): ReactElement {
  const { rank, player, showSeasons, outNote, onFollow } = props;
  const { note, outNoted } = rowNote(player, outNote && player.eliminatedCut !== null);
  return (
    <RankRow
      rank={rank}
      name={player.accountId}
      href={props.href}
      note={note}
      seasons={showSeasons ? player.seasons : null}
      own={player.isOwner}
      out={player.eliminated}
      outNoted={outNoted}
      moved={props.moved}
      onSelect={
        onFollow === undefined || player.eliminated
          ? undefined
          : () => {
              onFollow(player.accountId);
            }
      }
      attrs={{
        'data-testid': `standing-${player.accountId}`,
        'data-points': player.points,
        'data-seasons': player.seasonsActivated,
        'data-eliminated': player.eliminated ? 'true' : 'false',
      }}
    />
  );
}
