/**
 * @file   apps/web/src/components/PatternsPanel.tsx
 * @module web
 * @brief  "Patterns this round" (royale): what can still be scored and who was first (01 §8.1).
 *
 * Responsibility: every pattern active in the round's stage with its points (from the
 *                 server's view of the ruleset); a filled circle with a check when the viewer's
 *                 card has it this round. Beside the points, small and muted: "+50 % first"
 *                 while it is open (the first-completion bonus, D45), and a grey check with
 *                 "first: <name>" once someone completed it first (every name the server gave
 *                 the bonus on that draw), no bonus hint then (owner decision of 2026-12-07).
 *                 A long name wraps, never cut (fit F7); the names are the tooltip too.
 *                 A screen reader hears it whole ("still open, +50 % for the first", "first:
 *                 <name> (+50 %)"). Who completed what comes from the server's patternScored
 *                 events (the fold, ../playbackScoring); nothing is evaluated here. The panel
 *                 never scrolls, so it is a named region and no tab stop (the kit's `Panel` with
 *                 `scroll={false}`).
 * Depends on:     react, @seasonal/kit/react (Panel), ../game/labels, ../playback, ../types, ./matchSide.css
 * Used by:        ../game/MatchBody, ../game/WideArena
 * Spec:           docs/spec/01-game-design.md §8.1, §13
 */
import { Panel } from '@seasonal/kit/react';
import { Fragment, type ReactElement } from 'react';

import { prizeName } from '../game/labels.js';
import type { PlaybackView } from '../playback.js';
import type { MatchView } from '../types.js';
import './matchSide.css';

export function PatternsPanel({
  result,
  view,
}: {
  readonly result: MatchView;
  readonly view: PlaybackView;
}): ReactElement | null {
  const keys = result.stagePlan[view.roundStage]?.activePatterns ?? [];
  if (keys.length === 0) return null;
  // Patterns one number away on the player's own card (the server says which; none after the round).
  const toGo = new Set(view.roundOver ? [] : (result.ownOneToGo ?? []).map((o) => o.prize));
  return (
    // Never scrolls: a named region and no tab stop (owner decision of 2026-12-07).
    <Panel
      title="Patterns this round"
      level={3}
      look="plain"
      scroll={false}
      className="side-panel"
      data-testid="patterns-panel"
    >
      <ul className="pattern-rows">
        {keys.map((key) => (
          <PatternRow key={key} prize={key} result={result} view={view} toGo={toGo.has(key)} />
        ))}
      </ul>
    </Panel>
  );
}

// One pattern's line: its tick, name, points and who was first.
function PatternRow({
  prize: key,
  result,
  view,
  toGo,
}: {
  readonly prize: string;
  readonly result: MatchView;
  readonly view: PlaybackView;
  readonly toGo: boolean;
}): ReactElement {
  const p = view.roundPatterns[key];
  const mine = p?.mine === true;
  return (
    <li
      data-testid={`pattern-${key}`}
      className={
        [mine ? 'is-mine' : '', toGo ? 'is-togo' : ''].filter(Boolean).join(' ') || undefined
      }
    >
      <span className="pattern-tick" aria-label={mine ? 'you have it' : undefined}>
        {mine ? '✓' : ''}
      </span>
      <span className="pattern-name">{prizeName(key)}</span>
      {toGo ? <span className="pattern-bonus"> one to go</span> : null}
      <FirstBy firsts={p?.firsts ?? []} bonus={result.firstBonusPercent} />
      <span className="pattern-points">{String(result.patternPoints[key] ?? 0)} pts</span>
    </li>
  );
}

// Beside the points: an open pattern's first-completion bonus ("+50 % first", D45); once someone
// completed it first a small grey check and "first: <name>" (the whole names as the tooltip),
// no bonus hint. A screen reader hears "still open, +50 % for the first" or "first: <name>
// (+50 %)".
function FirstBy({
  firsts,
  bonus,
}: {
  readonly firsts: readonly string[];
  readonly bonus: number;
}): ReactElement {
  const percent = `+${String(bonus)} %`;
  if (firsts.length === 0) {
    return (
      <span className="pattern-first pattern-open sbr-muted" data-testid="pattern-first-bonus">
        <span aria-hidden="true">{`${percent} first`}</span>
        <span className="sbr-visually-hidden">{`still open, ${percent} for the first`}</span>
      </span>
    );
  }
  return (
    <span className="pattern-first sbr-muted" title={`first: ${firsts.join(', ')}`}>
      {firsts.map((name, i) => (
        <Fragment key={name}>
          {i === 0 ? '' : ' '}
          <span className="pattern-first-name">
            {i === 0 ? (
              <span className="pattern-first-check" aria-hidden="true">
                ✓
              </span>
            ) : null}
            {/* Its own element, so "first: <name>" is a text of its own (clarityScreens). */}
            <span>{`${i === 0 ? 'first: ' : ''}${name}${i < firsts.length - 1 ? ',' : ''}`}</span>
          </span>
        </Fragment>
      ))}
      <span className="sbr-visually-hidden">{` (${percent})`}</span>
    </span>
  );
}
