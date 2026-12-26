/**
 * @file   apps/web/src/manualMarking.ts
 * @module web
 * @brief  Manual-marking rules of the Test a match: tap, speed bonus, missed numbers (01 §6).
 *
 * Responsibility: pure state transitions for the owner's taps on one card. A tap on a drawn cell
 *                 marks it, with the speed bonus the server sent for that time inside the
 *                 speed window (looked up, audit-3 H6), without it later; taps on undrawn cells and after the round end are refused. A drawn cell
 *                 left open follows the starter's missed-number rule: autoMarkAfter marks it
 *                 without bonus after the delay, noAutoMark leaves it open until tapped. Points
 *                 come from the server; this file tracks marks and the bonus taps earned, which
 *                 the Test a match does not count (it computes the match before playback).
 *                 Production marking is validated by the server (WP-15).
 * Depends on:     ./types
 * Used by:        ./components/OwnerCard
 * Spec:           docs/spec/01-game-design.md §6, §8.1; docs/spec/15-implementation-plan.md WP-08
 */
import { secondsText, type Cell, type MissedNumbers, type QuickTestResult } from './types.js';

export interface ManualRules {
  readonly speedBonusSteps: QuickTestResult['speedBonusSteps'];
  readonly speedWindowMs: number;
  readonly missedNumbers: MissedNumbers;
  // The round has ended: taps are refused and nothing more is marked for the owner.
  readonly roundOver?: boolean;
}

export type Feedback =
  | { readonly kind: 'marked'; readonly bonus: number }
  | { readonly kind: 'refused' }
  | { readonly kind: 'alreadyMarked' }
  | { readonly kind: 'roundOver' }
  | { readonly kind: 'autoMarked'; readonly count: number; readonly delayMs: number };

export interface ManualState {
  readonly marks: readonly boolean[];
  readonly bonusEarned: number;
  readonly feedback: Feedback | null;
}

// Draw item → time (ms) the draw became visible to the owner.
type DrawTimes = ReadonlyMap<number, number>;

export function initialManualState(cells: readonly Cell[]): ManualState {
  return { marks: cells.map((c) => c.kind === 'free'), bonusEarned: 0, feedback: null };
}

// The bonus the server sent for a tap this long after its draw (audit-3 H6: looked up,
// never computed here); 0 before the draw and past the last step.
export function sentSpeedBonus(rules: ManualRules, deltaMs: number): number {
  if (deltaMs < 0) return 0;
  const ms = Math.round(deltaMs);
  return rules.speedBonusSteps.find((s) => ms <= s.untilMs)?.bonus ?? 0;
}

interface TapInput {
  readonly state: ManualState;
  readonly cells: readonly Cell[];
  readonly index: number;
  readonly drawTimes: DrawTimes;
  readonly now: number;
  readonly rules: ManualRules;
}

export function tapCell({ state, cells, index, drawTimes, now, rules }: TapInput): ManualState {
  const cell = cells[index];
  if (cell === undefined || cell.kind === 'free') return state;
  // The round end closes every open tap (01 §6).
  if (rules.roundOver === true) return { ...state, feedback: { kind: 'roundOver' } };
  if (state.marks[index] === true) return { ...state, feedback: { kind: 'alreadyMarked' } };
  const drawnAt = drawTimes.get(cell.value);
  if (drawnAt === undefined) return { ...state, feedback: { kind: 'refused' } };
  // Zero once the window has closed: a late tap marks without bonus.
  const bonus = sentSpeedBonus(rules, now - drawnAt);
  return {
    marks: withMark(state.marks, index),
    bonusEarned: state.bonusEarned + bonus,
    feedback: { kind: 'marked', bonus },
  };
}

type AutoMarkInput = Omit<TapInput, 'index'>;

// The open cells whose number has been drawn, with the time of the draw.
function openDrawn(
  marks: readonly boolean[],
  cells: readonly Cell[],
  drawTimes: DrawTimes,
): { readonly index: number; readonly drawnAt: number }[] {
  return cells.flatMap((cell, index) => {
    if (cell.kind === 'free' || marks[index] === true) return [];
    const drawnAt = drawTimes.get(cell.value);
    return drawnAt === undefined ? [] : [{ index, drawnAt }];
  });
}

// autoMarkAfter: mark every drawn, open cell whose delay has passed, without bonus.
// noAutoMark: nothing is marked for the owner (01 §6).
export function autoMarkMissed({
  state,
  cells,
  drawTimes,
  now,
  rules,
}: AutoMarkInput): ManualState {
  const rule = rules.missedNumbers;
  if (rule.kind !== 'autoMarkAfter') return state;
  const due = openDrawn(state.marks, cells, drawTimes).filter(
    (c) => now - c.drawnAt >= rule.delayMs,
  );
  if (due.length === 0) return state;
  const marks = due.reduce((all, c) => withMark(all, c.index), state.marks);
  return {
    ...state,
    marks,
    feedback: { kind: 'autoMarked', count: due.length, delayMs: rule.delayMs },
  };
}

// Earliest moment an open cell is due to be marked for the owner, so the caller can
// schedule exactly one timer; null under noAutoMark, once the round has ended (so no
// timer marks anything after the round end), or when nothing is open.
export function nextAutoMark(
  state: ManualState,
  cells: readonly Cell[],
  drawTimes: DrawTimes,
  rules: ManualRules,
): number | null {
  const rule = rules.missedNumbers;
  if (rule.kind !== 'autoMarkAfter' || rules.roundOver === true) return null;
  const open = openDrawn(state.marks, cells, drawTimes);
  return open.length === 0 ? null : Math.min(...open.map((c) => c.drawnAt + rule.delayMs));
}

export function feedbackText(feedback: Feedback | null): string {
  if (feedback === null) return 'Tap a drawn number on your card.';
  switch (feedback.kind) {
    case 'marked':
      return feedback.bonus > 0
        ? `Marked · speed bonus +${String(feedback.bonus)}`
        : 'Marked late · no speed bonus';
    case 'refused':
      return 'Not drawn yet — refused';
    case 'alreadyMarked':
      return 'Already marked';
    case 'roundOver':
      return 'Round over — no more taps';
    case 'autoMarked':
      return `Marked ${String(feedback.count)} for you without bonus (after ${secondsText(feedback.delayMs)} s)`;
  }
}

function withMark(marks: readonly boolean[], index: number): readonly boolean[] {
  const next = marks.slice();
  next[index] = true;
  return next;
}
