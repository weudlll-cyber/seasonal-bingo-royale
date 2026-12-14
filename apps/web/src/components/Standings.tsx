/**
 * @file   apps/web/src/components/Standings.tsx
 * @module web
 * @brief  Live standings: the top rows (20 unless changed) plus the owner's own, grouped (WP-08, D23).
 *
 * Responsibility: the current ranking (players still in first, ./standingsOrder) as rows: rank,
 *                 name, season icons (royale), points; the owner's row highlighted and, when the
 *                 scrolling list hides it, repeated in a strip below the list; eliminated dimmed
 *                 with "out". Royale groups: "Still in" and "Out of the match"; in the final "In
 *                 the final" and "Out of the match", each out row with the cut and points then
 *                 (from the server); order and rule as 01 §7.5. The list scrolls on its own: a
 *                 named tab stop (WCAG 2.1.1). With `onFollow` (out player or spectator, D24)
 *                 names of players still in are buttons, else links to profiles (`profileHref`).
 *                 With `showMoves` a row that moved up since the draw before wears a "▲"
 *                 (./useRankMoves). The panel tells the stylesheet the least widths of a name and
 *                 of the points (`--name-floor`, `--note-floor`, from all players): which names
 *                 and figures are listed changes from draw to draw, the column must not.
 * Depends on:     react, @seasonal/kit/react (useScrollHint), ./RankRow, ./useRankMoves, ../playback, ../shell/session (useScreens),
 *                 ../types,
 *                 ./matchSide.css
 * Used by:        ./Playback, ../game/MatchScreen, ../host/HostConsole
 * Spec:           docs/spec/01-game-design.md §7.5, §13 (D23, D24), docs/spec/15-implementation-plan.md WP-08
 */
import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactElement,
  type ReactNode,
  type RefObject,
} from 'react';

import { CountUp } from './CountUp.js';
import { GroupLabel, RankRow, type ProfileHref } from './RankRow.js';
import { useRankMoves } from './useRankMoves.js';
import type { PlaybackView, PlayerView } from '../playback.js';
import type { QuickTestResult } from '../types.js';
import './matchSide.css';
import { useScreens } from '../shell/session.js';
import { useScrollHint, useWholeRows } from '@seasonal/kit/react';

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
  const own = shown.find((p) => p.isOwner);
  const { list, pinned } = useOwnRowOutOfView();
  useScrollHint(list);
  useWholeRows(list);
  const row = (player: PlayerView, pin = false) => (
    <PlayerRow
      key={player.accountId}
      rank={view.standings.indexOf(player) + 1}
      player={player}
      showSeasons={royale}
      outNote={final}
      onFollow={onFollow}
      href={profileHref?.(player.accountId) ?? null}
      pinned={pin}
      moved={showMoves ? moved.has(player.accountId) : undefined}
    />
  );
  return (
    <section
      className="sk-panel sk-panel--bare standings-panel"
      data-testid="standings-panel"
      style={rowFloors(view.standings)}
    >
      <h3 className="sk-caption">Standings</h3>
      {/* The rows scroll inside the panel: a list with a name and a tab stop, so a keyboard can
          scroll it (WCAG 2.1.1); a region role would take the rows out of the list. */}
      <ol
        className="rank-list sk-dense-list sk-scroll-box"
        data-testid="standings"
        aria-label="Standings rows"
        tabIndex={0}
        ref={list}
      >
        {royale && firstOut !== 0 ? (
          <GroupLabel key="in" text={final ? 'In the final' : 'Still in'} />
        ) : null}
        {shown.map((player, i) => [
          i === firstOut ? <GroupLabel key="out" text="Out of the match" divider /> : null,
          row(player),
        ])}
      </ol>
      {/* The viewer's row, in a strip of its own below the list while the list has it out
          of view: it never covers another row. */}
      {pinned && own !== undefined ? (
        <ol className="rank-list rank-pinned sk-dense-list">{row(own, true)}</ol>
      ) : null}
    </section>
  );
}

// A character's room in em: the demo match's names take 0.57 a letter; a digit is up to 0.65
// (the own row's points are bold), and " pts" takes 2.
const EM_PER_LETTER = 0.6;
const EM_PER_DIGIT = 0.65;
const EM_OF_UNIT = 2;

// The least widths of a name and of the points in the wide screens' standings
// (../game/widePanels.css), from all players: the longest name, and the digits of the highest
// points (this font's digits differ in width, so a new figure widened the column after the fit).
function rowFloors(players: readonly PlayerView[]): CSSProperties {
  const longest = Math.max(0, ...players.map((p) => p.accountId.length));
  const digits = String(Math.max(0, ...players.map((p) => p.points))).length;
  return {
    '--name-floor': `${(longest * EM_PER_LETTER).toFixed(1)}em`,
    '--note-floor': `${(digits * EM_PER_DIGIT + EM_OF_UNIT).toFixed(2)}em`,
  } as CSSProperties;
}

// Whether the viewer's row lies outside the visible part of the scrolling list.
function useOwnRowOutOfView(): {
  readonly list: RefObject<HTMLOListElement | null>;
  readonly pinned: boolean;
} {
  const list = useRef<HTMLOListElement>(null);
  const [pinned, setPinned] = useState(false);
  useEffect(() => {
    const root = list.current;
    const target = root?.querySelector('.rank-row.is-own');
    // Test DOMs (jsdom) have no IntersectionObserver or ResizeObserver; every browser has.
    if (root == null || target == null || typeof IntersectionObserver === 'undefined') {
      setPinned(false);
      return undefined;
    }
    const watch = new IntersectionObserver(
      ([entry]) => {
        setPinned((entry?.intersectionRatio ?? 1) < 0.99);
      },
      { root, threshold: [0, 0.99, 1] },
    );
    watch.observe(target);
    // The pin takes its strip from the list, so the list can scroll only because the pin is on
    // (after a window grew: 413 px of rows in the 380 px the pin leaves, 421 px without it). The
    // list's size is read when it changes and the pin goes when the rows fit without it; the
    // state is written in the next frame, outside the observer's delivery (no loop notice).
    let frame = 0;
    const resize =
      typeof ResizeObserver === 'undefined'
        ? null
        : new ResizeObserver(() => {
            cancelAnimationFrame(frame);
            frame = requestAnimationFrame(() => {
              const strip = root.parentElement?.querySelector('.rank-pinned');
              const stripHeight = strip?.getBoundingClientRect().height ?? 0;
              if (stripHeight > 0 && root.scrollHeight <= root.clientHeight + stripHeight + 1) {
                setPinned(false);
              }
            });
          });
    resize?.observe(root);
    return () => {
      cancelAnimationFrame(frame);
      resize?.disconnect();
      watch.disconnect();
    };
  });
  return { list, pinned };
}

interface RowProps {
  readonly rank: number;
  readonly player: PlayerView;
  readonly showSeasons: boolean;
  // In the final an out row says when the player went out and with how many points.
  readonly outNote: boolean;
  readonly onFollow: StandingsProps['onFollow'];
  readonly href: string | null;
  // The copy of the viewer's row in the strip below the list.
  readonly pinned: boolean;
  readonly moved: boolean | undefined;
}

// The row's note and whether it already says "out": in the final an out row names its cut and
// points; in the strip below the list that stays on one line (the small "out" badge and the points,
// the long text as the row's tooltip and for screen readers; owner decision of 2026-12-06, evening).
function rowNote(
  player: PlayerView,
  noted: boolean,
  pinned: boolean,
): { readonly note: ReactNode; readonly outNoted: boolean } {
  const points = player.outPoints ?? player.points;
  const long = `out in cut ${String(player.eliminatedCut)} · ${String(points)} pts`;
  if (noted && pinned) {
    return {
      note: (
        <span title={long}>
          {String(points)} pts<span className="sbr-visually-hidden">, {long}</span>
        </span>
      ),
      outNoted: false,
    };
  }
  if (noted) return { note: long, outNoted: true };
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
  const { note, outNoted } = rowNote(
    player,
    outNote && player.eliminatedCut !== null,
    props.pinned,
  );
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
        'data-testid': props.pinned ? 'own-row-pinned' : `standing-${player.accountId}`,
        'data-points': player.points,
        'data-seasons': player.seasonsActivated,
        'data-eliminated': player.eliminated ? 'true' : 'false',
      }}
    />
  );
}
