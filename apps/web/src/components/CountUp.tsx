/**
 * @file   apps/web/src/components/CountUp.tsx
 * @module web/components
 * @brief  A points number that rolls up to its new value instead of jumping (owner decision of 2026-12-06).
 *
 * Responsibility: shows `value`; when it changes the shown number counts from the old value to the
 *                 new one in about 0.6 s (ease-out). A screen reader gets only the final value:
 *                 while the number rolls the moving digits are hidden from it and the final value
 *                 stands in the same place, unseen (./results.css); once settled it is one plain
 *                 text. So the number has its final width from the first frame: a fit that
 *                 measures during the roll sees the row as it will be.
 *                 Under reduced motion, and on the first render, the value is simply there. The
 *                 server decides the points; this only dresses their change.
 * Depends on:     react, ../useReducedMotion, ./results.css
 * Used by:        ./Standings (the rows' points), ./OwnerStatusPanel (the place-and-points line)
 * Spec:           docs/spec/01-game-design.md §13; docs/concepts/arena-look.md
 */
import { useEffect, useRef, useState, type ReactElement } from 'react';

import { useReducedMotion } from '../useReducedMotion.js';
import './results.css';

// The roll's length.
const COUNT_UP_MS = 600;

// The number to show now: `value`, or on its way there from where it was.
function useCountUp(value: number, ms: number = COUNT_UP_MS): number {
  const reduced = useReducedMotion();
  const [shown, setShown] = useState(value);
  const shownRef = useRef(value);
  useEffect(() => {
    if (reduced || shownRef.current === value) {
      shownRef.current = value;
      setShown(value);
      return undefined;
    }
    const from = shownRef.current;
    const start = performance.now();
    let frame = 0;
    const step = (now: number): void => {
      // A frame's time can be older than `start` (a late frame): the roll never runs backwards.
      const t = Math.min(1, Math.max(0, (now - start) / ms));
      // Ease-out: fast at first, settling on the value.
      const next = t >= 1 ? value : Math.round(from + (value - from) * (1 - (1 - t) ** 3));
      shownRef.current = next;
      setShown(next);
      if (t < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(frame);
    };
  }, [value, reduced, ms]);
  return shown;
}

export function CountUp({ value }: { readonly value: number }): ReactElement {
  const shown = useCountUp(value);
  if (shown === value) return <>{String(value)}</>;
  return (
    <span className="count-up">
      <span aria-hidden="true">{String(shown)}</span>
      <span className="count-up-final">{String(value)}</span>
    </span>
  );
}
