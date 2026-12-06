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
  return (
    <section
      className="sk-panel side-panel"
      data-testid="patterns-panel"
      aria-label="Patterns this round"
      // Scrolls where the column is short: a named tab stop, so a keyboard can reach it.
      tabIndex={0}
    >
      <h3>Patterns this round</h3>
      <ul className="pattern-rows">
        {keys.map((key) => {
          const p = view.roundPatterns[key];
          return (
            <li
              key={key}
              data-testid={`pattern-${key}`}
              className={p?.mine ? 'is-mine' : undefined}
            >
              <span className="pattern-tick" aria-label={p?.mine ? 'you have it' : undefined}>
                {p?.mine ? '✓' : ''}
              </span>
              <span className="pattern-name">{prizeName(key)}</span>
              <span className="pattern-points">{String(result.patternPoints[key] ?? 0)} pts</span>
              {p === undefined || p.firsts.length === 0 ? (
                <span className="pattern-first pattern-open sbr-muted">still open</span>
              ) : (
                <span className="pattern-first sbr-muted">
                  {`first: ${p.firsts.join(', ')}`}
                  <span className="pattern-bonus">{` (+${String(result.firstBonusPercent)} %)`}</span>
                </span>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
