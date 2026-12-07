/**
 * @file   apps/web/src/host/HostPatterns.tsx
 * @module web/host
 * @brief  "Patterns reached" on the host console: one compact row per pattern of the stage.
 *
 * Responsibility: the stage's active patterns of a royale round (owner decision of 2026-12-07,
 *                 replacing the one-line patterns text under the controls): reached ones first,
 *                 each with its name and points and "first: <name> · draw <n> (<ball>)" and "+N
 *                 more" for the completions after the first (all names are in the match log);
 *                 the open ones muted below. A row reached on the newest draw glows briefly (the
 *                 kit's motion.css stops it under reduced motion). At most the first completer
 *                 shows per pattern, so the list stays one or two short lines a pattern and
 *                 never scrolls. Who completed what is the fold of the server's patternScored
 *                 events (../playbackScoring); nothing is evaluated here.
 * Depends on:     react, ../game/labels, ../playback (types), ../types, ./hostPatterns.css
 * Used by:        ./WideConsole
 * Spec:           docs/spec/01-game-design.md §8.1, §13; docs/concepts/arena-look.md
 */
import type { ReactElement } from 'react';

import { decidedAt, prizeName } from '../game/labels.js';
import type { PlaybackView } from '../playback.js';
import type { QuickTestResult } from '../types.js';
import './hostPatterns.css';

export function HostPatterns({
  result,
  view,
}: {
  readonly result: QuickTestResult;
  readonly view: PlaybackView;
}): ReactElement | null {
  const keys = result.stagePlan[view.roundStage]?.activePatterns ?? [];
  if (keys.length === 0) return null;
  const reached = keys.filter((k) => view.roundPatterns[k]?.firstDraw !== undefined);
  const open = keys.filter((k) => !reached.includes(k));
  const newest = view.drawsSoFar.length - 1;
  return (
    <section className="host-patterns" data-testid="host-patterns" aria-label="Patterns reached">
      <h3 className="sk-caption">Patterns reached</h3>
      <ul>
        {reached.map((key) => (
          <Reached
            key={key}
            prize={key}
            points={result.patternPoints[key] ?? 0}
            view={view}
            fresh={view.roundPatterns[key]?.firstDraw?.index === newest}
          />
        ))}
        {open.map((key) => (
          <li key={key} className="host-pattern is-open" data-testid={`host-pattern-${key}`}>
            <span className="host-pattern__name">{prizeName(key)}</span>
            <span className="host-pattern__points">
              {String(result.patternPoints[key] ?? 0)} pts
            </span>
            <span className="sbr-visually-hidden">, still open</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

// A reached pattern: its first completer, the draw, and how many came after.
function Reached(props: {
  readonly prize: string;
  readonly points: number;
  readonly view: PlaybackView;
  readonly fresh: boolean;
}): ReactElement {
  const p = props.view.roundPatterns[props.prize];
  const first = p?.firsts[0] ?? '';
  const at =
    p?.firstDraw === undefined ? '' : ` · ${decidedAt(p.firstDraw.index, p.firstDraw.item)}`;
  const more = (p?.firsts.length ?? 1) - 1 + (p?.later ?? 0);
  return (
    <li
      className={`host-pattern is-reached${props.fresh ? ' is-fresh' : ''}`}
      data-testid={`host-pattern-${props.prize}`}
    >
      <span className="host-pattern__name">{prizeName(props.prize)}</span>
      <span className="host-pattern__points">{String(props.points)} pts</span>
      <span className="host-pattern__first">
        {`first: ${first}${at}`}
        {more > 0 ? <span className="host-pattern__more">{` · +${String(more)} more`}</span> : null}
      </span>
    </li>
  );
}
