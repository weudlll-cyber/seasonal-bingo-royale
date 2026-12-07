/**
 * @file   apps/web/src/components/PatternsLine.tsx
 * @module web
 * @brief  The round's patterns in one line under the recap, where it fits (owner decision of
 *         2026-11-28).
 *
 * Responsibility: every pattern active in the round's stage with its points, in one line; shown
 *                 only where the whole line fits its column (else nothing: the round's panel
 *                 names them). With `wrap` (the host console, owner decision of 2026-12-06,
 *                 evening) it wraps like text at a large font: no scroll box, no scrollbar; it is
 *                 left out only where its last line would be cut by the box that clips it (the
 *                 docked console at 24 px and more). Display only.
 * Depends on:     react, ../game/labels, ../playback (types), ../types
 * Used by:        ../game/WideArena, ../host/WideConsole
 * Spec:           docs/spec/01-game-design.md §8.1, §13; docs/concepts/fit-audit.md §12
 */
import { useEffect, useLayoutEffect, useRef, useState, type ReactElement } from 'react';

import { prizeName } from '../game/labels.js';
import type { PlaybackView } from '../playback.js';
import type { QuickTestResult } from '../types.js';

/** True when the element's bottom lies below the nearest ancestor that clips or scrolls. */
function endsBelowClip(el: HTMLElement): boolean {
  const bottom = el.getBoundingClientRect().bottom;
  for (let up = el.parentElement; up !== null; up = up.parentElement) {
    if (getComputedStyle(up).overflowY !== 'visible') {
      return bottom > up.getBoundingClientRect().bottom + 1;
    }
  }
  return false;
}

export function PatternsLine({
  result,
  view,
  wrap = false,
}: {
  readonly result: QuickTestResult;
  readonly view: PlaybackView;
  readonly wrap?: boolean;
}): ReactElement | null {
  const keys = result.stagePlan[view.roundStage]?.activePatterns ?? [];
  const line = useRef<HTMLParagraphElement>(null);
  const [fits, setFits] = useState(true);
  // A new width: ask again.
  useEffect(() => {
    const again = (): void => {
      setFits(true);
    };
    window.addEventListener('resize', again);
    return () => {
      window.removeEventListener('resize', again);
    };
  }, []);
  useLayoutEffect(() => {
    const el = line.current;
    if (!fits || el === null) return;
    // One line: it must fit its column's width. Wrapping: it must end inside the box that clips
    // it (the largest font's last line may not be cut, and nothing may scroll).
    const cut = wrap ? endsBelowClip(el) : el.scrollWidth > el.clientWidth + 1;
    if (cut) setFits(false);
  });
  if (keys.length === 0 || !fits) return null;
  const parts = keys.map(
    (key) => `${prizeName(key)} ${String(result.patternPoints[key] ?? 0)} pts`,
  );
  return (
    <p
      ref={line}
      className={wrap ? 'patterns-line patterns-line--wrap' : 'patterns-line'}
      data-testid="patterns-line"
    >
      Patterns this round: {parts.join(' · ')}
    </p>
  );
}
