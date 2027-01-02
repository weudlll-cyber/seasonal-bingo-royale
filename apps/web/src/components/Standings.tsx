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
 *                 (from the server); order and rule as 01 §7.5. The kit's `Panel` scrolls the list
 *                 in its body, a named tab stop while it scrolls (WCAG 2.1.1), and keeps at least 3
 *                 rows whole in sight (`leastRows`, owner decision of 2026-11-28); the rows are
 *                 ./PlayerRanking's (the kit's `Ranking`). With `onFollow` (out player or
 *                 spectator, D24) names of players still in are buttons, else links to profiles
 *                 (`profileHref`). With `showMoves` a row that moved up since the draw before wears
 *                 a "▲" and slides (./useRankMoves). The panel tells the stylesheet the least width
 *                 of a name (`--name-floor`, from all players) and the list that of the points:
 *                 which names and figures are listed changes from draw to draw, the column must not.
 * Depends on:     react, @seasonal/kit/react (Panel), ./PlayerRanking, ./useRankMoves,
 *                 ../playback, ../shell/session (useScreens), ../types, ./matchSide.css
 * Used by:        ./Playback, ../game/MatchBody, ../host/HostConsole
 * Spec:           docs/spec/01-game-design.md §7.5, §13 (D23, D24), docs/spec/15-implementation-plan.md WP-08
 */
import type { CSSProperties, ReactElement, ReactNode } from 'react';

import { CountUp } from './CountUp.js';
import { PlayerRanking, type PlayerRankRow, type ProfileHref } from './PlayerRanking.js';
import { useRankMoves, useRising } from './useRankMoves.js';
import type { PlaybackView, PlayerView } from '../playback.js';
import type { MatchView } from '../types.js';
import './matchSide.css';
import { useScreens } from '../shell/session.js';
import { Panel } from '@seasonal/kit/react';

interface StandingsProps {
  readonly result: MatchView;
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
  const rising = useRising(moved);
  const rowOf = (player: PlayerView) =>
    playerRow({
      rank: view.standings.indexOf(player) + 1,
      player,
      showSeasons: royale,
      outNote: final,
      onFollow,
      href: profileHref?.(player.accountId) ?? null,
      moved: showMoves ? moved.has(player.accountId) : undefined,
      rising: showMoves && rising.has(player.accountId),
    });
  const still = shown.slice(0, firstOut === -1 ? undefined : firstOut).map((p) => p.accountId);
  const out = firstOut === -1 ? [] : shown.slice(firstOut).map((p) => p.accountId);
  const groups = [
    ...(royale && still.length > 0
      ? [{ label: final ? 'In the final' : 'Still in', keys: still }]
      : []),
    ...(out.length > 0 ? [{ label: 'Out of the match', keys: out }] : []),
  ];
  return (
    // The panel keeps at least 3 rows whole in sight; its body scrolls the list and holds the own row.
    <Panel
      title="Standings"
      level={3}
      look="plain"
      leastRows={LEAST_ROWS}
      className="standings-panel"
      data-testid="standings-panel"
      style={nameFloor(view.standings)}
    >
      <PlayerRanking
        rows={shown.map(rowOf)}
        own={shown.find((p) => p.isOwner)?.accountId}
        label="Standings rows"
        groups={groups}
        points={view.standings.map((p) => p.points)}
        scroll={false}
        data-testid="standings"
      />
    </Panel>
  );
}

// A letter's room in em: the demo match's names take 0.57 a letter.
const EM_PER_LETTER = 0.6;

// The least width of a name (the wide screens' standings, ../game/widePanels.css), from all
// players: the longest name.
function nameFloor(players: readonly PlayerView[]): CSSProperties {
  const longest = Math.max(0, ...players.map((p) => p.accountId.length));
  return { '--name-floor': `${(longest * EM_PER_LETTER).toFixed(1)}em` } as CSSProperties;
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
  // Sliding now (./useRankMoves): the row's motion mark for the played match's frame sequences.
  readonly rising: boolean;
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

function playerRow(props: RowProps): PlayerRankRow {
  const { rank, player, showSeasons, outNote, onFollow } = props;
  const { note, outNoted } = rowNote(player, outNote && player.eliminatedCut !== null);
  return {
    key: player.accountId,
    place: rank,
    name: player.accountId,
    href: props.href,
    note,
    seasons: showSeasons ? player.seasons : null,
    out: player.eliminated,
    outNoted,
    movedUp: props.moved,
    onSelect:
      onFollow === undefined || player.eliminated
        ? undefined
        : () => {
            onFollow(player.accountId);
          },
    attrs: {
      'data-testid': `standing-${player.accountId}`,
      'data-points': player.points,
      'data-seasons': player.seasonsActivated,
      'data-eliminated': player.eliminated ? 'true' : 'false',
      // Sliding and glowing while it rises (../game/arenaStatus.css).
      ...(props.moved === true ? { className: 'is-moved' } : {}),
      'data-sk-motion': props.rising ? '' : undefined,
    },
  };
}
