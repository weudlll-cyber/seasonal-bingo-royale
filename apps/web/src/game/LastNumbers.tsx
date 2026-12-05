/**
 * @file   apps/web/src/game/LastNumbers.tsx
 * @module web/game
 * @brief  "Last numbers": the draws before the newest as a row of small balls, newest first.
 *
 * Responsibility: the arena's version of the drawn-numbers row (owner decision of 2026-12-05):
 *                 the five draws before the current ball as round balls in their column's tone,
 *                 dark text, the letter and the number (a season symbol: its icon and name).
 *                 In the pause between rounds no ball is current, so the newest five show. The
 *                 newest draw stays in the row for a screen reader and the tests
 *                 (`draw-newest`, visually hidden while the big ball shows it). The speed-window
 *                 line stays under the row where the viewer taps. Display only.
 * Depends on:     react, ../components/SeasonIcon, ../types
 * Used by:        ./WideBall, ./MatchScreen
 * Spec:           docs/spec/01-game-design.md §6, §13
 */
import type { ReactElement } from 'react';

import { SeasonIcon } from '../components/SeasonIcon.js';
import { ballLabel, itemTone, seasonOfSymbol, secondsText } from '../types.js';

// How many small balls the row shows.
const SHOWN = 5;

export function LastNumbers({
  draws,
  speedWindowMs,
  showWindow,
  paused,
}: {
  readonly draws: readonly number[];
  readonly speedWindowMs: number;
  readonly showWindow: boolean;
  readonly paused: boolean;
}): ReactElement {
  // Newest first. The current ball shows the newest, so the row starts after it (not in a pause).
  const newestFirst = [...draws].reverse();
  const skip = paused ? 0 : 1;
  const newest = paused ? undefined : newestFirst[0];
  return (
    <div className="last-numbers">
      <p className="arena-caption">Last numbers</p>
      <div
        className="draw-ticker last-balls"
        data-testid="draw-ticker"
        role="region"
        aria-label="Drawn numbers"
      >
        {newest === undefined ? null : (
          <span className="sbr-visually-hidden" data-testid="draw-newest" data-item={newest}>
            {ballLabel(newest)}
          </span>
        )}
        {newestFirst.slice(skip, skip + SHOWN).map((item, i) => (
          <Ball key={`${String(item)}-${String(draws.length - skip - i)}`} item={item} />
        ))}
      </div>
      {showWindow ? (
        <p className="sbr-muted last-window">
          Speed window: {secondsText(speedWindowMs)} s after each draw
        </p>
      ) : null}
    </div>
  );
}

// One small ball: a season symbol has its icon and its name, a number its letter and number.
function Ball({ item }: { readonly item: number }): ReactElement {
  const season = seasonOfSymbol(item);
  return (
    <span className="last-ball" data-item={item} data-tone={itemTone(item)}>
      {/* Read as "G 52"; shown tight as "G52" to fit a small ball. */}
      {season === null ? (
        <span aria-hidden="true">{ballLabel(item).replace(' ', '')}</span>
      ) : (
        <SeasonIcon season={season} size="0.9rem" />
      )}
      <span className="sbr-visually-hidden">{ballLabel(item)}</span>
    </span>
  );
}
