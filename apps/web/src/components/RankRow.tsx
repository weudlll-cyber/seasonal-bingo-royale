/**
 * @file   apps/web/src/components/RankRow.tsx
 * @module web
 * @brief  One ranked row (rank, name, seasons, points, "out") and the group labels between rows.
 *
 * Responsibility: the row the standings and the final placement share: rank, name, the
 *                 four season marks (./SeasonSet: earned icons, discs with a ring; royale), the points or
 *                 another note, the viewer's own row highlighted, an eliminated row dimmed
 *                 with "out"; the name as a profile link where the screen gives one, or a
 *                 name that can be selected (a watcher follows that player, D24), the name
 *                 alone: no step badges in a match's rows (owner decision of 2026-11-26); and
 *                 the group labels ("Still in", "Out of the match" after a divider); a place 1-3
 *                 in the final placement wears a small glossy medal before its name; a row that
 *                 moved up since the draw before wears a "▲" with its name ("moved up").
 *                 Season marks have shapes and names, so colour never carries meaning alone.
 *                 The player's figure stands as a small bust before the name (./PlayerFigure,
 *                 2026-12-08), laughing in the winner's row. On desktop widths a row stays one
 *                 line: the name's type gives way, never the points (./useRowFit; picture
 *                 review of 2026-12-08).
 * Depends on:     react, ./PlayerFigure, ./SeasonSet, ./useRowFit, ../types, ./results.css
 * Used by:        ./Standings, ./FinalPlacement, ../game/InterludeCards
 * Spec:           docs/spec/01-game-design.md §7.5, §8.4, §13
 */
import { useRef, type ReactElement, type ReactNode, type RefObject } from 'react';

import { PlayerBust } from './PlayerFigure.js';
import { SeasonSet } from './SeasonSet.js';
import { useRowFit } from './useRowFit.js';
import type { Season } from '../types.js';
import './results.css';

const MEDALS = ['gold', 'silver', 'bronze'] as const;

// The profile link of a shown name, or null for a name without a profile (bots).
export type ProfileHref = (name: string) => string | null;

interface RankRowProps {
  readonly rank: number;
  readonly name: string;
  // The player's profile (live match screen only); plain text without it.
  readonly href?: string | null | undefined;
  // Points ("120 pts") or, in classic types, the prizes won.
  readonly note: ReactNode;
  // The seasons collected (royale), null where seasons do not exist.
  readonly seasons: readonly Season[] | null;
  readonly own: boolean;
  readonly out: boolean;
  // Test hooks and data the acceptance tests read (data-points, data-place …).
  readonly attrs: Readonly<Record<string, string | number>>;
  // Makes the name a button (a watcher follows this player, D24).
  readonly onSelect?: (() => void) | undefined;
  // The note already says the player is out ("out in cut 2 · 515 pts"): no "out" badge.
  readonly outNoted?: boolean;
  // Moved up since the draw before (the live standings): a "▲" until the next draw.
  readonly moved?: boolean;
  // Place 1, 2 or 3 of the final placement: a small gold, silver or bronze medal before the name.
  readonly medal?: number | undefined;
}

export function RankRow(props: RankRowProps): ReactElement {
  const { rank, note, seasons, own, out } = props;
  const moved = props.moved === true;
  const className = `rank-row${own ? ' is-own' : ''}${out ? ' is-out' : ''}${moved ? ' is-moved' : ''}`;
  const row = useRef<HTMLLIElement>(null);
  const nameRef = useRef<HTMLElement>(null);
  // One line on desktop widths: the name's type gives way, never the points (./useRowFit).
  useRowFit(row, nameRef);
  return (
    <li ref={row} className={className} {...props.attrs}>
      <span className="rank-num">#{rank}</span>
      {props.medal === undefined ? null : (
        <span className="rank-medal" data-medal={MEDALS[props.medal - 1]} aria-hidden="true" />
      )}
      {/* The player's figure before the name; the winner of the final placement laughs. */}
      <PlayerBust name={props.name} happy={props.medal === 1} />
      <RankName {...props} nameRef={nameRef} />
      {moved ? (
        <span className="rank-moved" role="img" aria-label="moved up">
          ▲
        </span>
      ) : null}
      {seasons === null ? null : <SeasonSet seasons={seasons} className="rank-seasons" />}
      <span className="rank-note">{note}</span>
      {out && props.outNoted !== true ? <span className="rank-out">out</span> : null}
    </li>
  );
}

// A watcher's button to follow the player (D24), else the name, linked to the profile
// where the screen gives one.
function RankName({
  name,
  href,
  own,
  onSelect,
  nameRef,
}: RankRowProps & { readonly nameRef: RefObject<HTMLElement | null> }): ReactElement {
  if (onSelect !== undefined)
    return (
      <button
        ref={nameRef as RefObject<HTMLButtonElement | null>}
        type="button"
        className="rank-name rank-name-btn"
        onClick={onSelect}
      >
        {name}
        <span className="sbr-visually-hidden"> — show this card</span>
      </button>
    );
  return (
    <span ref={nameRef} className="rank-name">
      {href == null ? name : <a href={href}>{name}</a>}
      {own ? <span className="sbr-visually-hidden"> (you)</span> : null}
    </span>
  );
}

// An out row's note, "out in cut K · P pts" (D23); on a narrow desktop row its lead may be left
// out of sight, never the points (./useRowFit `is-terse`).
export function OutNote({
  cut,
  points,
}: {
  readonly cut: number | null;
  readonly points: number;
}): ReactElement {
  return (
    <>
      <span className="rank-note-cut">out in cut {String(cut)} · </span>
      {String(points)} pts
    </>
  );
}

// Names a group of rows ("Still in", "Out of the match" after a divider); not a row of
// its own for screen readers.
export function GroupLabel({
  text,
  divider = false,
}: {
  readonly text: string;
  readonly divider?: boolean;
}): ReactElement {
  return (
    <li className={divider ? 'rank-divider' : 'rank-group'} aria-hidden="true">
      {text}
    </li>
  );
}
