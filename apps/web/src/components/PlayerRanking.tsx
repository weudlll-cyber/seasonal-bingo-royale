/**
 * @file   apps/web/src/components/PlayerRanking.tsx
 * @module web
 * @brief  The kit's `Ranking` with Bingo's rows: rank, name, seasons, points, "out", group labels.
 *
 * Responsibility: the list the standings, the final placement and the recap share (step A, K364). The
 *                 kit's `Ranking` draws the rows (place, body, figure), the viewer's own row (`data-sk-own`,
 *                 held in view by the kit's scroll box), the dimmed out rows and the dividers between
 *                 groups; this file gives it Bingo's words and parts: the place as "#n" (`placeText`), the
 *                 body with a small glossy medal before places 1-3, the player's figure (./PlayerFigure,
 *                 laughing in the winner's row), the name (a profile link, or a button a watcher follows,
 *                 D24; the name alone, no step badges, owner decision of 2026-11-26) and, where the list
 *                 shows movement, a "▲" with its place kept free in a row that stayed; the figure holds the
 *                 four season marks (./SeasonSet, royale), the points or another note, and "out" unless the
 *                 note says it. Names are never broken (`names="ellipsis"`), a group's label is no row for
 *                 a screen reader (`dividerHidden`). Each row carries the test hooks its screen gives.
 *                 `noteFloor` is the least width of a list's points, from the highest of all players.
 * Depends on:     react, @seasonal/kit/react (Ranking), ./PlayerFigure, ./SeasonSet, ../types,
 *                 ./playerRanking.css
 * Used by:        ./Standings, ./FinalPlacement, ../game/InterludeCards
 * Spec:           docs/spec/01-game-design.md §7.5, §8.4, §13
 */
import { Ranking, type RankGroup, type RankRowBase } from '@seasonal/kit/react';
import type { CSSProperties, ReactElement, ReactNode } from 'react';

import { PlayerBust } from './PlayerFigure.js';
import { SeasonSet } from './SeasonSet.js';
import type { Season } from '../types.js';
import './playerRanking.css';

const MEDALS = ['gold', 'silver', 'bronze'] as const;

// A character's room in em: a digit is up to 0.65 (the own row's points are bold), " pts" takes 2.
const EM_PER_DIGIT = 0.65;
const EM_OF_UNIT = 2;

// The least width of a list's points (`--note-floor`), from the highest of all players: this
// font's digits differ in width, so the season marks stood crooked and a new figure widened the
// standings' column after the fit.
function noteFloor(points: readonly number[]): string {
  const digits = String(Math.max(0, ...points)).length;
  return `${(digits * EM_PER_DIGIT + EM_OF_UNIT).toFixed(2)}em`;
}

// The profile link of a shown name, or null for a name without a profile (bots).
export type ProfileHref = (name: string) => string | null;

// One player's row: the kit's (`key` is the name, `place` the server's place, `out`, `attrs` the test
// hooks and data the acceptance tests read) and what Bingo shows in it.
export interface PlayerRankRow extends RankRowBase {
  readonly name: string;
  // The player's profile; plain text without it.
  readonly href?: string | null | undefined;
  // Points ("120 pts") or, in classic types, the prizes won.
  readonly note: ReactNode;
  // The seasons collected (royale), null where seasons do not exist.
  readonly seasons: readonly Season[] | null;
  // Makes the name a button (a watcher follows this player, D24).
  readonly onSelect?: (() => void) | undefined;
  // The note already says the player is out ("out in cut 2 · 515 pts"): no "out" badge.
  readonly outNoted?: boolean;
  // Moved up since the draw before: a "▲" until the next draw. False keeps its place empty;
  // undefined (a list that shows no movement) has no place for it.
  readonly movedUp?: boolean | undefined;
  // Place 1, 2 or 3 of the final placement: a small gold, silver or bronze medal before the name.
  readonly medal?: number | undefined;
}

interface PlayerRankingProps {
  readonly rows: readonly PlayerRankRow[];
  // The key of the viewer's row.
  readonly own?: string | undefined;
  readonly label: string;
  readonly groups?: readonly RankGroup[] | undefined;
  // Every player's points: the points of a row are at least as wide as the highest (`--note-floor`),
  // so the season marks stand in one column. Left out where the rows show no points to align.
  readonly points?: readonly number[] | undefined;
  // `false`: the list does not scroll, its frame does (a panel, the result frame).
  readonly scroll?: boolean;
  readonly 'data-testid'?: string;
}

export function PlayerRanking(props: PlayerRankingProps): ReactElement {
  const { rows, own, label, groups, scroll, points, 'data-testid': testId } = props;
  const style = points === undefined ? undefined : { '--note-floor': noteFloor(points) };
  return (
    // No box of its own: the wrapper only carries the points' least width to every row.
    <div className="player-ranking-floor" style={style as CSSProperties | undefined}>
      <Ranking
        className="player-ranking sk-dense-list"
        rows={rows}
        label={label}
        {...(own === undefined ? {} : { own })}
        {...(groups === undefined ? {} : { groups })}
        {...(scroll === undefined ? {} : { scroll })}
        {...(testId === undefined ? {} : { 'data-testid': testId })}
        names="ellipsis"
        dividerHidden
        placeText={(row) => `#${String(row.place)}`}
        renderRow={(row) => <RowBody row={row} own={own === row.key} />}
        renderFigure={(row) => <RowFigure row={row} />}
      />
    </div>
  );
}

function RowBody({
  row,
  own,
}: {
  readonly row: PlayerRankRow;
  readonly own: boolean;
}): ReactElement {
  return (
    <>
      {row.medal === undefined ? null : (
        <span className="rank-medal" data-medal={MEDALS[row.medal - 1]} aria-hidden="true" />
      )}
      {/* The player's figure before the name; the winner of the final placement laughs. */}
      <PlayerBust name={row.name} happy={row.medal === 1} />
      <RankName row={row} own={own} />
      {row.movedUp === undefined ? null : <MovedMark now={row.movedUp} />}
    </>
  );
}

// Seasons, points and "out" are one box: where the row has no room they move under the name
// together, never the points alone (the kit's figure).
function RowFigure({ row }: { readonly row: PlayerRankRow }): ReactElement {
  return (
    <>
      {row.seasons === null ? null : <SeasonSet seasons={row.seasons} className="rank-seasons" />}
      <span className="rank-note">{row.note}</span>
      {row.out === true && row.outNoted !== true ? <span className="rank-out">out</span> : null}
    </>
  );
}

// The "▲", or its place kept free (./playerRanking.css): a row never grows when its player moves
// up, so the standings' column keeps the width the fit measured.
function MovedMark({ now }: { readonly now: boolean }): ReactElement {
  return now ? (
    <span className="rank-moved" role="img" aria-label="moved up">
      ▲
    </span>
  ) : (
    <span className="rank-moved" aria-hidden="true" />
  );
}

// A watcher's button to follow the player (D24), else the name, linked to the profile
// where the screen gives one.
function RankName({
  row,
  own,
}: {
  readonly row: PlayerRankRow;
  readonly own: boolean;
}): ReactElement {
  const { name, href, onSelect } = row;
  if (onSelect !== undefined)
    return (
      <button type="button" className="rank-name rank-name-btn" title={name} onClick={onSelect}>
        {name}
        <span className="sbr-visually-hidden"> — show this card</span>
      </button>
    );
  return (
    <span className="rank-name" title={name}>
      {href == null ? name : <a href={href}>{name}</a>}
      {own ? <span className="sbr-visually-hidden"> (you)</span> : null}
    </span>
  );
}
