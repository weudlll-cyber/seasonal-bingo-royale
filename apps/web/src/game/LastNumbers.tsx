/**
 * @file   apps/web/src/game/LastNumbers.tsx
 * @module web/game
 * @brief  "Last numbers": the draws before the newest as a row of small balls, newest first.
 *
 * Responsibility: the arena's version of the drawn-numbers row (owner decision of 2026-12-05):
 *                 the five draws before the current ball as the kit's glossy balls (`sk-ball`,
 *                 K146) in their column's tone, dark text, the letter and the number (a season
 *                 symbol: its icon and name), under the kit's caption (`sk-caption`, K147).
 *                 In the pause between rounds no ball is current, so the newest five show. The
 *                 newest draw stays in the row for a screen reader and the tests
 *                 (`draw-newest`, visually hidden while the big ball shows it). `draws` are the
 *                 landed ones; while the next ball is on its way (`onTheWay`) the big spot already
 *                 shows that one, so the newest landed draw is in the row at that same moment
 *                 (owner decision of 2026-12-12: no gap). The speed-window
 *                 line (`SpeedWindowLine`) stays under the row on a phone where the viewer taps;
 *                 a wide page sets it under the machine, the row beside the drum. Display only.
 * Depends on:     react, ../components/SeasonIcon, ../types
 * Used by:        ./WideBall, ./MatchScreen
 * Spec:           docs/spec/01-game-design.md §6, §13
 */
import type { ReactElement } from 'react';

import { SeasonIcon } from '../components/SeasonIcon.js';
import { ballLabel, itemTone, seasonOfSymbol, secondsText } from '../types.js';

// How many small balls the row shows.
const SHOWN = 5;
const PLACES = [0, 1, 2, 3, 4] as const;

export function LastNumbers({
  draws,
  speedWindowMs,
  showWindow,
  paused,
  onTheWay = false,
}: {
  // The landed draws of the round (./useLanding), oldest first.
  readonly draws: readonly number[];
  readonly speedWindowMs: number;
  readonly showWindow: boolean;
  readonly paused: boolean;
  // The next ball is on its way: the big spot shows it, not the newest of `draws`.
  readonly onTheWay?: boolean;
}): ReactElement {
  // Newest first. While the big spot shows the newest the row starts after it (not in a pause).
  const newestFirst = [...draws].reverse();
  const skip = paused || onTheWay ? 0 : 1;
  return (
    <div className="last-numbers">
      {/* The heading stands only over a ball: at the first draw the current ball is the only one
          (owner decision of 2026-12-06, evening). */}
      {draws.length > skip ? <p className="sk-caption">Last numbers</p> : null}
      {/* The five places are outlines of the balls' size from the first draw (owner decision of
          2026-12-12): the row never changes size while it fills, so no draw moves a box. They are
          a layer of their own (not children of the ticker, which the play-throughs count); the
          ticker lies over them. On a phone (not wide) they are not shown. */}
      <div className="last-row">
        <div className="last-places" aria-hidden="true">
          {PLACES.map((place) => (
            <span
              key={place}
              className="last-place"
              data-filled={place < newestFirst.length - skip}
            />
          ))}
        </div>
        <div
          className="draw-ticker last-balls"
          data-testid="draw-ticker"
          role="region"
          aria-label="Drawn numbers"
        >
          {/* Every draw is a child, as in the plain ticker (the play-throughs count them): the
              newest is read only while the ball above shows it, the five before it are shown,
              the older ones are `hidden`. */}
          {newestFirst.map((item, i) => {
            const key = `${String(item)}-${String(draws.length - i)}`;
            if (i < skip) return <Current key={key} item={item} />;
            return (
              <Ball key={key} item={item} shown={i < skip + SHOWN} newest={!paused && i === 0} />
            );
          })}
        </div>
      </div>
      {showWindow ? <SpeedWindowLine speedWindowMs={speedWindowMs} /> : null}
    </div>
  );
}

// "Speed window: 3 s from when the ball lands", with the match's own window (2026-12-08):
// under the row on a phone, under the machine on a wide page (./WideBall).
export function SpeedWindowLine({
  speedWindowMs,
}: {
  readonly speedWindowMs: number;
}): ReactElement {
  return (
    <p className="sbr-muted last-window">
      Speed window: {secondsText(speedWindowMs)} s from when the ball lands
    </p>
  );
}

// The newest draw: the current ball shows it, so here it is for screen readers and the tests.
function Current({ item }: { readonly item: number }): ReactElement {
  return (
    <span className="sbr-visually-hidden" data-testid="draw-newest" data-item={item}>
      {ballLabel(item)}
    </span>
  );
}

// One small ball, the kit's glossy ball with the label on its colour (`sk-ball`, face "tone"; its
// colour is the column's tone, ./arenaLook.css): a season symbol has its icon and its name, a
// number its letter and number.
function Ball({
  item,
  shown,
  newest,
}: {
  readonly item: number;
  readonly shown: boolean;
  // The newest landed draw, in the row while the next ball is on its way.
  readonly newest: boolean;
}): ReactElement {
  const season = seasonOfSymbol(item);
  return (
    <span
      className={shown ? 'last-ball sk-ball' : 'last-older'}
      data-testid={newest ? 'draw-newest' : undefined}
      hidden={!shown}
      data-item={item}
      data-tone={itemTone(item)}
      data-sk-face="tone"
    >
      {/* Read as "G 52"; shown as the letter small above the number. */}
      {season === null ? (
        <>
          <span className="last-ball__letter" aria-hidden="true">
            {ballLabel(item).split(' ')[0]}
          </span>
          <span aria-hidden="true">{ballLabel(item).split(' ')[1]}</span>
        </>
      ) : (
        <SeasonIcon season={season} size="0.9rem" />
      )}
      <span className="sbr-visually-hidden">{ballLabel(item)}</span>
    </span>
  );
}
