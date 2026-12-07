/**
 * @file   apps/web/src/components/PatternsPanel.tsx
 * @module web
 * @brief  "Patterns this round" (royale): what can still be scored and who was first (01 §8.1).
 *
 * Responsibility: every pattern active in the round's stage with its points (from the
 *                 server's view of the ruleset); a tick when the viewer's card has it this
 *                 round; "first: <name> (+50 %)" once someone completed it first (every name
 *                 the server gave the bonus on that draw, D45), "still open" before. In the
 *                 arena look "first: <name>" shows, 14 px muted, beside the name (owner
 *                 decision of 2026-12-06), the bonus and "still open" are for screen readers. Who completed what comes from the server's patternScored events
 *                 (the fold, ../playbackScoring); nothing is evaluated here.
 * Depends on:     react, ../game/labels, ../playback, ../types, ./matchSide.css
 * Used by:        ../game/MatchScreen, ../game/WideArena
 * Spec:           docs/spec/01-game-design.md §8.1, §13
 */
import type { ReactElement } from 'react';

import { prizeName } from '../game/labels.js';
import type { PlaybackView } from '../playback.js';
import type { QuickTestResult } from '../types.js';
import './matchSide.css';

export function PatternsPanel({
  result,
  view,
}: {
  readonly result: QuickTestResult;
  readonly view: PlaybackView;
}): ReactElement | null {
  const keys = result.stagePlan[view.roundStage]?.activePatterns ?? [];
  if (keys.length === 0) return null;
  // Patterns one number away on the player's own card (the server says which; none after the round).
  const toGo = new Set(view.roundOver ? [] : (result.ownOneToGo ?? []).map((o) => o.prize));
  return (
    <section
      className="sk-panel sk-panel--bare side-panel"
      data-testid="patterns-panel"
      aria-label="Patterns this round"
      // Scrolls where the column is short: a named tab stop, so a keyboard can reach it.
      tabIndex={0}
    >
      <h3 className="sk-caption">Patterns this round</h3>
      <ul className="pattern-rows">
        {keys.map((key) => (
          <PatternRow key={key} prize={key} result={result} view={view} toGo={toGo.has(key)} />
        ))}
      </ul>
    </section>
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
  readonly result: QuickTestResult;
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
      <span className="pattern-points">{String(result.patternPoints[key] ?? 0)} pts</span>
      <FirstBy firsts={p?.firsts ?? []} bonus={result.firstBonusPercent} />
    </li>
  );
}

// "first: <name>" (visible) with the bonus for a screen reader, or "still open".
function FirstBy({
  firsts,
  bonus,
}: {
  readonly firsts: readonly string[];
  readonly bonus: number;
}): ReactElement {
  if (firsts.length === 0) {
    return <span className="pattern-first pattern-open sbr-muted">still open</span>;
  }
  return (
    <span className="pattern-first sbr-muted">
      {`first: ${firsts.join(', ')}`}
      <span className="pattern-bonus">{` (+${String(bonus)} %)`}</span>
    </span>
  );
}
