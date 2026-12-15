/**
 * @file   apps/web/src/components/OwnerCard.tsx
 * @module web
 * @brief  One of the owner's cards: taps, speed bonus, missed-number rule (WP-08, 01 §6).
 *
 * Responsibility: render the owner's card of the current round with its season cells. With
 *                 `manual` a tap or Enter/Space on a drawn cell marks it under ../manualMarking
 *                 (speed bonus, late tap, refused undrawn cells, missed-number rule). The speed
 *                 bonus shows apart from the points, as the Test a match computes the match before
 *                 playback. With `auto` the card shows the server's marks. The parent remounts it
 *                 per round; between rounds the last number stays and every tap is refused.
 *                 It wears the live player screen's card look (../game/liveCard.css, imported
 *                 by ../game/arena.css); its cells carry their column's tone, and in a live
 *                 match a drawn, unmarked cell says so (`drawn`, ../game/arenaLook.css).
 * Depends on:     react, ./BingoHeader, ./CellFace, ../manualMarking, ../useReducedMotion, ../types,
 *                 ../game/arena.css
 * Used by:        ./OwnerArea; TapGrid also by the live card (../game/LiveCard)
 * Spec:           docs/spec/01-game-design.md §6, §13; docs/spec/15-implementation-plan.md WP-08
 */
import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactElement } from 'react';

import { BingoHeader } from './BingoHeader.js';
import { CellFace, cellBoxStyle, isUndealt, seasonOfCell } from './CellFace.js';
import {
  autoMarkMissed,
  feedbackText,
  initialManualState,
  nextAutoMark,
  tapCell,
  type ManualRules,
  type ManualState,
} from '../manualMarking.js';
import { useReducedMotion } from '../useReducedMotion.js';
import { ballLabel, columnTone, type Card, type QuickTestResult } from '../types.js';
import '../game/arena.css';

interface OwnerCardProps {
  readonly accountId: string;
  readonly card: Card;
  readonly serverMarks: readonly boolean[];
  readonly result: QuickTestResult;
  readonly drawsSoFar: readonly number[];
  // The round has ended: its last number is shown, but taps are closed (01 §6).
  readonly roundOver: boolean;
}

export function OwnerCard(props: OwnerCardProps): ReactElement {
  const { accountId, card, serverMarks, result, drawsSoFar, roundOver } = props;
  const manualMode = result.markingMode === 'manual';
  const rules = useMemo<ManualRules>(() => ({ ...result, roundOver }), [result, roundOver]);
  const [manual, setManual] = useState<ManualState>(() => initialManualState(card.cells));
  const [lastTapped, setLastTapped] = useState<number | null>(null);
  const drawTimes = useDrawTimes(drawsSoFar);
  useAutoMarker({ enabled: manualMode, manual, setManual, card, drawTimes, rules });
  const marks = manualMode ? manual.marks : serverMarks;
  const tap = (index: number): void => {
    if (!manualMode) return;
    setLastTapped(index);
    setManual((state) =>
      tapCell({
        state,
        cells: card.cells,
        index,
        drawTimes: drawTimes.current,
        now: Date.now(),
        rules,
      }),
    );
  };
  // The live player screen's card look (.live-card, ../game/liveCard.css): card colours,
  // thumb-sized cells; the texts in the card's ink.
  return (
    <div className="live-card">
      <strong>{accountId} (you)</strong>
      <TapGrid card={card} marks={marks} lastTapped={lastTapped} onTap={tap} />
      {manualMode ? (
        <p className="live-card-feedback" data-testid="owner-bonus">
          +{String(manual.bonusEarned)} speed bonus (not counted in Test a match cuts)
        </p>
      ) : null}
      <p className="live-card-feedback" data-testid="owner-feedback" role="status">
        {/* In a pause the hint would ask for a tap the card refuses. */}
        {manualMode
          ? feedbackText(manual.feedback ?? (roundOver ? { kind: 'roundOver' } : null))
          : 'Marking: numbers are marked for you'}
      </p>
    </div>
  );
}

// Remember when each draw first became visible; the speed window and the missed-number
// delay run from that moment.
function useDrawTimes(drawsSoFar: readonly number[]): { readonly current: Map<number, number> } {
  const times = useRef(new Map<number, number>());
  const now = Date.now();
  for (const item of drawsSoFar) if (!times.current.has(item)) times.current.set(item, now);
  return times;
}

interface MarkerArgs {
  readonly enabled: boolean;
  readonly manual: ManualState;
  readonly setManual: (update: (state: ManualState) => ManualState) => void;
  readonly card: Card;
  readonly drawTimes: { readonly current: Map<number, number> };
  readonly rules: ManualRules;
}

// One timer for the earliest missed number due to be marked for the owner; re-armed
// after every state change. Never armed under noAutoMark. A timer can fire a moment
// before Date.now() reaches dueAt (Firefox rounds the clock); marking then would change
// nothing and nothing would re-arm it, so it waits the rest first.
function useAutoMarker({ enabled, manual, setManual, card, drawTimes, rules }: MarkerArgs): void {
  const dueAt = enabled ? nextAutoMark(manual, card.cells, drawTimes.current, rules) : null;
  useEffect(() => {
    if (dueAt === null) return undefined;
    let id = 0;
    const fire = (): void => {
      const now = Date.now();
      if (now < dueAt) {
        id = window.setTimeout(fire, dueAt - now);
        return;
      }
      setManual((state) =>
        autoMarkMissed({ state, cells: card.cells, drawTimes: drawTimes.current, now, rules }),
      );
    };
    id = window.setTimeout(fire, Math.max(0, dueAt - Date.now()));
    return () => {
      window.clearTimeout(id);
    };
  }, [dueAt, setManual, card, drawTimes, rules]);
}

// Screen-reader name of a cell: "G 52", the season of a symbol cell, or "free".
function cellName(cell: Card['cells'][number]): string {
  if (cell.kind === 'free') return 'free';
  return isUndealt(cell) ? 'no number yet' : ballLabel(cell.value);
}

interface TapGridProps {
  readonly card: Card;
  readonly marks: readonly boolean[];
  readonly lastTapped: number | null;
  readonly onTap: (index: number) => void;
  // The numbers drawn so far (the live card): a drawn cell not yet marked is `data-drawn`, which
  // the arena look rings and pulses. The Test a match passes none.
  readonly drawn?: readonly number[];
  // The cells that would complete a pattern of this round ("one to go", from the server): an
  // open one is `data-togo`, which the arena look rings and breathes.
  readonly toGo?: readonly number[];
}

// The hints an open cell wears: a drawn number not yet marked, a cell one number from a pattern.
function cellHints(
  cell: Card['cells'][number],
  index: number,
  marked: boolean,
  lists: {
    readonly drawn?: readonly number[] | undefined;
    readonly toGo?: readonly number[] | undefined;
  },
): { 'data-drawn'?: 'true'; 'data-togo'?: 'true' } {
  if (marked) return {};
  return {
    ...(cell.kind !== 'free' && lists.drawn?.includes(cell.value) === true
      ? { 'data-drawn': 'true' as const }
      : {}),
    ...(lists.toGo?.includes(index) === true ? { 'data-togo': 'true' as const } : {}),
  };
}

export function TapGrid({
  card,
  marks,
  lastTapped,
  onTap,
  drawn,
  toGo,
}: TapGridProps): ReactElement {
  const reduced = useReducedMotion();
  const onKey = (e: KeyboardEvent<HTMLButtonElement>, index: number): void => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    onTap(index);
  };
  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(5, var(--cell-size, 2.6rem))',
        gap: '2px',
      }}
    >
      <BingoHeader />
      {card.cells.map((cell, i) => {
        const marked = marks[i] === true;
        const animate = !reduced && marked && lastTapped === i;
        return (
          <button
            key={i}
            type="button"
            onClick={() => {
              onTap(i);
            }}
            onKeyDown={(e) => {
              onKey(e, i);
            }}
            aria-label={cellName(cell)}
            aria-pressed={marked}
            data-testid={`owner-cell-${String(i)}`}
            data-value={cell.kind === 'free' ? '' : String(cell.value)}
            data-marked={marked ? 'true' : 'false'}
            {...cellHints(cell, i, marked, { drawn, toGo })}
            data-tone={columnTone(i)}
            data-season={seasonOfCell(card, i) ?? undefined}
            className={animate ? 'sbr-anim-mark' : undefined}
            style={cellBoxStyle(card, i, marked)}
          >
            <CellFace card={card} index={i} marked={marked} />
          </button>
        );
      })}
    </div>
  );
}
