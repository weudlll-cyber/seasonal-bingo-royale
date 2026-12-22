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
 *                 2026-12-08), laughing in the winner's row.
 * Depends on:     react, ./PlayerFigure, ./SeasonSet, ../types, ../useReducedMotion,
 *                 ./results.css
 * Used by:        ./Standings, ./FinalPlacement, ../game/InterludeCards
 * Spec:           docs/spec/01-game-design.md §7.5, §8.4, §13
 */
import { useEffect, useState, type ReactElement, type ReactNode } from 'react';

import { PlayerBust } from './PlayerFigure.js';
import { SeasonSet } from './SeasonSet.js';
import type { Season } from '../types.js';
import { useReducedMotion } from '../useReducedMotion.js';
import './results.css';

const MEDALS = ['gold', 'silver', 'bronze'] as const;

// A character's room in em: a digit is up to 0.65 (the own row's points are bold), " pts" takes 2.
const EM_PER_DIGIT = 0.65;
const EM_OF_UNIT = 2;

// The least width of a list's points (`--note-floor`), from the highest of all players: this
// font's digits differ in width, so the season marks stood crooked and a new figure widened the
// standings' column after the fit.
export function noteFloor(points: readonly number[]): string {
  const digits = String(Math.max(0, ...points)).length;
  return `${(digits * EM_PER_DIGIT + EM_OF_UNIT).toFixed(2)}em`;
}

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
  // Moved up since the draw before (the live standings): a "▲" until the next draw. False keeps
  // its place empty; left out where the list shows no movement.
  readonly moved?: boolean | undefined;
  // Place 1, 2 or 3 of the final placement: a small gold, silver or bronze medal before the name.
  readonly medal?: number | undefined;
}

// How long a moved row slides and glows (../game/arenaStatus.css, look-glow).
const RISE_MS = 1_200;

// Whether the row is sliding now, for the played match's frame sequences (kit K171): from the
// render that gives it the class `is-moved` (the slide starts with the class, so the mark must be
// in the same commit, not one effect later), for the animation's length; never under reduced motion.
function useRising(moved: boolean): boolean {
  const reduced = useReducedMotion();
  const [settled, setSettled] = useState(false);
  useEffect(() => {
    if (!moved || reduced) return undefined;
    const done = window.setTimeout(() => {
      setSettled(true);
    }, RISE_MS);
    return () => {
      window.clearTimeout(done);
      setSettled(false);
    };
  }, [moved, reduced]);
  return moved && !reduced && !settled;
}

export function RankRow(props: RankRowProps): ReactElement {
  const { rank, note, seasons, own, out } = props;
  const moved = props.moved === true;
  const className = `rank-row${own ? ' is-own' : ''}${out ? ' is-out' : ''}${moved ? ' is-moved' : ''}`;
  const rising = useRising(moved);
  return (
    <li
      className={className}
      {...props.attrs}
      // The viewer's row: the kit keeps it in sight or pins its copy.
      data-sk-own={own ? '' : undefined}
      data-sk-motion={rising ? '' : undefined}
    >
      <span className="rank-num">#{rank}</span>
      {props.medal === undefined ? null : (
        <span className="rank-medal" data-medal={MEDALS[props.medal - 1]} aria-hidden="true" />
      )}
      {/* The player's figure before the name; the winner of the final placement laughs. */}
      <PlayerBust name={props.name} happy={props.medal === 1} />
      <RankName {...props} />
      {props.moved === undefined ? null : <MovedMark now={moved} />}
      {/* One unit on a phone (results.css): where the row has no room, seasons, points and "out"
          move under the name together, never the points alone. */}
      <span className="rank-figures">
        {seasons === null ? null : <SeasonSet seasons={seasons} className="rank-seasons" />}
        <span className="rank-note">{note}</span>
        {out && props.outNoted !== true ? <span className="rank-out">out</span> : null}
      </span>
    </li>
  );
}

// The "▲", or its place kept free (results.css): a row never grows when its player moves up, so
// the standings' column keeps the width the fit measured.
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
function RankName({ name, href, own, onSelect }: RankRowProps): ReactElement {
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
    <li className={divider ? 'rank-divider' : 'rank-group'} aria-hidden="true" data-sk-row="head">
      {text}
    </li>
  );
}
