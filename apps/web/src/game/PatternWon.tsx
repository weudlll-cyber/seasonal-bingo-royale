/**
 * @file   apps/web/src/game/PatternWon.tsx
 * @module web/game
 * @brief  The pill over the card when the player wins a pattern: "First 1 row! +150" for 2.4 s.
 *
 * Responsibility: watches the player's patterns of the round (the server's `mine` flags, folded
 *                 in ../playback) and, when one turns on, shows a pill in an always-present
 *                 status region (so a screen reader announces it) for 2.4 s; it scales in, floats
 *                 up and fades (./arenaLook.css; plain under reduced motion). "First <pattern>! +n"
 *                 when the player was first, else "<pattern>! +n" (owner decision of 2026-12-06);
 *                 n is what the server awarded for that completion, the first bonus included
 *                 (`award`, folded from the patternScored event), the pattern's base points only
 *                 where a view has none. Nothing is evaluated here, and a pattern already won when
 *                 the screen opens does not show a pill.
 * Depends on:     react, ../game/labels (prizeName), ../playback (types), ../types
 * Used by:        ./ArenaCards
 * Spec:           docs/spec/01-game-design.md §8.1, §13
 */
import { useEffect, useRef, useState, type ReactElement } from 'react';

import type { PlaybackView } from '../playback.js';
import type { QuickTestResult } from '../types.js';
import { prizeName } from './labels.js';

// How long the pill stays.
const PATTERN_PILL_MS = 2_400;

export function PatternWon({
  result,
  view,
}: {
  readonly result: QuickTestResult;
  readonly view: PlaybackView;
}): ReactElement {
  const keys = result.stagePlan[view.roundStage]?.activePatterns ?? [];
  const mine = keys.filter((key) => view.roundPatterns[key]?.mine === true);
  const known = useRef<ReadonlySet<string> | null>(null);
  const [pill, setPill] = useState<{ readonly text: string; readonly id: number } | null>(null);
  const mineKey = mine.join('|');
  useEffect(() => {
    const before = known.current;
    known.current = new Set(mine);
    const fresh = before === null ? undefined : mine.find((key) => !before.has(key));
    if (fresh === undefined) return undefined;
    // What the game really awarded (the first bonus included), else the pattern's base points.
    const award = view.roundPatterns[fresh]?.award;
    const points = award?.points ?? result.patternPoints[fresh] ?? 0;
    const lead = award?.first === true ? 'First ' : '';
    setPill({ text: `${lead}${prizeName(fresh)}! +${String(points)}`, id: Date.now() });
    const timer = window.setTimeout(() => {
      setPill(null);
    }, PATTERN_PILL_MS);
    return () => {
      window.clearTimeout(timer);
    };
    // `mine` is read through its key: a new array each render would restart the pill.
  }, [mineKey]);
  return (
    <div className="pattern-won-region" role="status" data-testid="pattern-won">
      {pill === null ? null : (
        <span key={pill.id} className="pattern-won" data-sk-motion="">
          {pill.text}
        </span>
      )}
    </div>
  );
}
