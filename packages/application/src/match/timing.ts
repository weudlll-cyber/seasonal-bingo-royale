/**
 * @file   packages/application/src/match/timing.ts
 * @module application/match
 * @brief  Timing inputs of a match: missed-number rule, owner delay, draw gap (01 §5, §6).
 *
 * Responsibility: turn the starter's choices into the values a match runs with (live
 *                 engine and Test a match):
 *                 the missed-number rule with its delay raised to at least the speed
 *                 window, the delay the owner's cards are computed with (the owner's
 *                 later taps are not known before playback, so noAutoMark uses the
 *                 default delay), and the timed-draw gap kept inside the allowed range,
 *                 which starts at landing + longest tap time + 0.3 s (D10, D12); asynchronous
 *                 matches have their own range (01 §5); and when a draw's ball has landed,
 *                 where its speed window and missed-number delay start (01 §6).
 * Depends on:     @sbr/contracts, @sbr/domain (types)
 * Used by:        ./engine, ./flow, ./taps, apps/server/src/dev/quicktest.ts, ../index, ./create
 * Spec:           docs/spec/01-game-design.md §5, §6; docs/spec/15-implementation-plan.md WP-08
 */
import {
  ASYNC_DRAW_INTERVAL_MS,
  DEFAULT_AUTO_MARK_DELAY_MS,
  landingMs,
  REALTIME_DRAW_INTERVAL_MS,
  shortestDrawIntervalMs,
  type DrawPace,
} from '@sbr/contracts';
import type { MatchMode, MissedNumbers } from '@sbr/domain';

// The starter's rule; an autoMarkAfter delay is never shorter than the speed window.
export function chosenMissedNumbers(
  chosen: MissedNumbers | undefined,
  speedWindowMs: number,
): MissedNumbers {
  const rule = chosen ?? { kind: 'autoMarkAfter', delayMs: DEFAULT_AUTO_MARK_DELAY_MS };
  if (rule.kind === 'noAutoMark') return rule;
  return { kind: 'autoMarkAfter', delayMs: Math.max(speedWindowMs, rule.delayMs) };
}

// Allowed timed-draw gap: from the landing + the match's longest tap time + 0.3 s (D12,
// 2026-12-08; so the set interval is the real pace, and the round end and classic prizes are
// decided before the next number, D10) to the realtime max;
// an asynchronous match draws every minute to every day (01 §5).
export function drawRange(
  speedWindowMs: number,
  missed: MissedNumbers,
  mode: MatchMode = 'realtime',
): { readonly min: number; readonly max: number } {
  if (mode === 'async') return ASYNC_DRAW_INTERVAL_MS;
  const delay = missed.kind === 'autoMarkAfter' ? missed.delayMs : null;
  return { min: shortestDrawIntervalMs(speedWindowMs, delay), max: REALTIME_DRAW_INTERVAL_MS.max };
}

// The starter's or host's draw gap, kept inside the allowed range (01 §5, D12).
export function withinDrawRange(
  ms: number,
  speedWindowMs: number,
  missed: MissedNumbers,
  mode: MatchMode = 'realtime',
): number {
  const { min, max } = drawRange(speedWindowMs, missed, mode);
  return Math.min(max, Math.max(min, ms));
}

// How long after a draw its ball has landed on the screens, from the match's settings at the
// moment: the speed window and the missed-number delay start then (01 §6, 2026-12-07).
export function landingOf(record: {
  readonly settings: DrawPace;
  readonly ruleset: { readonly mode: MatchMode };
}): number {
  return landingMs(record.settings, record.ruleset.mode);
}

// Delay the server computes the owner's cards with: the chosen one, or the default
// under noAutoMark, because the owner's later taps are not known before playback.
export function delayOf(rule: MissedNumbers): number {
  return rule.kind === 'autoMarkAfter' ? rule.delayMs : DEFAULT_AUTO_MARK_DELAY_MS;
}
