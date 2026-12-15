/**
 * @file   apps/web/src/game/FittedNames.tsx
 * @module web/game
 * @brief  The cut's names in two lines, then "and N more" (owner decision of 2026-11-28).
 *
 * Responsibility: show the server's names of the players out (it sends up to eight) as many as
 *                 fit in two lines of the list's width, measured on the page, and count the rest
 *                 in "and N more" together with those the server did not name. The count goes up
 *                 from one name, so the list is never higher than its two lines: the screen's fit
 *                 measures it as it first stands, and content that only shrinks asks for no new
 *                 fit. Where nothing can be measured every name shows. The viewer's own name is
 *                 highlighted and kept in sight. Display only.
 * Depends on:     react, ./labels
 * Used by:        ./InterludeCards
 * Spec:           docs/spec/01-game-design.md §7 (D20), §13; docs/concepts/fit-audit.md §12
 */
import { useEffect, useLayoutEffect, useRef, useState, type ReactElement } from 'react';

import { moreLine } from './labels.js';

interface FittedNamesProps {
  readonly names: readonly string[];
  // Everyone who is out, named or not.
  readonly total: number;
  readonly me: string | null;
}

export function FittedNames({ names, total, me }: FittedNamesProps): ReactElement {
  const list = useRef<HTMLUListElement>(null);
  // How many names stand, and whether one more was found not to fit.
  const [{ count, full }, setFit] = useState({ count: 1, full: false });
  // A new width, or other names: count from one again.
  const key = names.join(',');
  useEffect(() => {
    const again = (): void => {
      setFit({ count: 1, full: false });
    };
    again();
    window.addEventListener('resize', again);
    return () => {
      window.removeEventListener('resize', again);
    };
  }, [key]);
  // One name more while the list stays within two of its lines and their gap; the first that does
  // not fit is taken off again.
  useLayoutEffect(() => {
    const el = list.current;
    if (el === null) return;
    const line = (el.firstElementChild as HTMLElement | null)?.offsetHeight ?? 0;
    if (line === 0) {
      if (count < names.length) setFit({ count: names.length, full: true });
    } else if (el.scrollHeight > 2.75 * line) {
      if (count > 1) setFit({ count: count - 1, full: true });
    } else if (!full && count < names.length) {
      setFit({ count: count + 1, full: false });
    }
  });
  // The viewer's own name stays among those shown.
  const own = me !== null && names.includes(me) ? names.indexOf(me) : -1;
  const shown =
    own >= count ? [...names.slice(0, count - 1), names[own] ?? ''] : names.slice(0, count);
  const more = total - shown.length;
  return (
    <ul ref={list} className="interlude-names" data-testid="recap-out">
      {shown.map((name) => (
        <li key={name} className={name === me ? 'is-own' : undefined}>
          {name}
        </li>
      ))}
      {more > 0 ? <li className="sbr-muted">{moreLine(more)}</li> : null}
    </ul>
  );
}
