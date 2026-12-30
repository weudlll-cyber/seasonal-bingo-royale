/**
 * @file   apps/web/src/host/HostDrawControls.tsx
 * @module web/host
 * @brief  The host's draw control in a live match: Draw next, timed/host switch, seconds (D8).
 *
 * Responsibility: a big "Draw next" for host draws (also Space while no field has focus), usable
 *                 only while the round runs, the previous speed window has closed (D10) and the
 *                 timed interval since the last draw has passed, with a seconds countdown until
 *                 then (D13); hidden in the pause between rounds (D21). A "Host draws" / "Timed
 *                 draws" switch (../components/DrawModeSwitch) and the timed-draw interval
 *                 (seconds live, minutes in an asynchronous match) change at any time over the
 *                 socket (draw.setMode); the server clamps it; values below the shortest
 *                 interval or outside a minute to a day are not sent, a message says why (D12).
 * Depends on:     @seasonal/kit/react, react, ../components/DrawModeSwitch, ../game/labels, ../game/socket,
 *                 ../game/useLiveMatch (types), ../playback (types), ../types,
 *                 ../shell/session, ./asyncTiming (minutesProblem), ./TimingFields
 * Used by:        ./HostConsole
 * Spec:           docs/spec/01-game-design.md §5 (D8, D12, D13), §7 (D21); docs/spec/06-realtime-architecture.md §4.1
 */
import { ActionMessage } from '@seasonal/kit/react';
import { useEffect, useState, type ReactElement } from 'react';

import { DrawModeSwitch } from '../components/DrawModeSwitch.js';
import { intervalText, problemText } from '../game/labels.js';
import { minutesProblem } from './asyncTiming.js';
import { intervalProblem } from './TimingFields.js';
import { intent } from '../game/socket.js';
import type { LiveState } from '../game/useLiveMatch.js';
import type { PlaybackView } from '../playback.js';
import type { DomainEventLike } from '../types.js';
import { useServerCountdown } from '../shell/session.js';

// The latest draw's speed window is still open: no speedWindowClosed after it yet.
export function windowOpen(events: readonly DomainEventLike[]): boolean {
  for (let i = events.length - 1; i >= 0; i -= 1) {
    const type = events[i]?.type;
    if (type === 'speedWindowClosed' || type === 'roundStarted') return false;
    if (type === 'drawMade') return true;
  }
  return false;
}

// Space draws while focus is not on a field or button (those keep their own Space).
function useSpaceKey(action: () => void): void {
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      const target = e.target;
      const onField =
        target instanceof HTMLElement && /^(INPUT|SELECT|TEXTAREA|BUTTON)$/.test(target.tagName);
      if (e.code !== 'Space' || onField) return;
      e.preventDefault();
      action();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
    };
  }, [action]);
}

export function HostDrawControls({
  live,
  view,
}: {
  readonly live: LiveState;
  readonly view: PlaybackView;
}): ReactElement {
  const settings = live.match.settings;
  const [note, setNote] = useState<string | null>(null);
  const hostMode = settings.drawMode === 'host';
  const { canDraw, left, drawNext } = useDrawNext(live, view, setNote);
  const locked = left !== null && left > 0;
  // In the pause between rounds nothing is drawn: no Draw next and no line about it (D21).
  const paused = view.roundOver;
  return (
    <section
      className="sk-panel sk-panel--bare sbr-stack"
      aria-label="Draw control"
      data-testid="host-draw-controls"
    >
      {/* Draw next exists for host draws only; timed draws need nothing pressed. */}
      {hostMode && !paused ? (
        <button
          type="button"
          className="sk-btn sk-btn--primary host-draw"
          data-testid="host-draw-next"
          disabled={!canDraw}
          onClick={drawNext}
        >
          {locked ? `Draw next in ${String(left)} s` : 'Draw next'}
        </button>
      ) : null}
      {paused ? null : (
        <p className="sbr-muted">{drawHint(hostMode, canDraw, settings.drawIntervalMs)}</p>
      )}
      <ModeSwitch
        code={live.match.code}
        settings={settings}
        unitMs={live.match.mode === 'async' ? 60_000 : 1_000}
        shortestMs={live.view.drawIntervalRangeMs.min}
        onAnswer={setNote}
      />
      {note === null ? null : <ActionMessage tone="error">{note}</ActionMessage>}
    </section>
  );
}

// Whether Draw next may be pressed now, the seconds until it unlocks (D13), and the press
// itself (also on the Space key).
function useDrawNext(
  live: LiveState,
  view: PlaybackView,
  setNote: (note: string | null) => void,
): { readonly canDraw: boolean; readonly left: number | null; readonly drawNext: () => void } {
  // After a press, Draw next waits until that draw has arrived (the event count grew), so
  // a second press never lands inside the new number's open window (found by the
  // real-game play-through).
  const [pressedAt, setPressedAt] = useState<number | null>(null);
  const pending = pressedAt !== null && live.view.events.length <= pressedAt;
  // D13: locked until the next number would have come under timed draws.
  const left = useServerCountdown(live.match.nextDrawAt);
  const canDraw =
    live.match.settings.drawMode === 'host' &&
    !pending &&
    !(left !== null && left > 0) &&
    !view.roundOver &&
    !view.finished &&
    !windowOpen(live.view.events);
  const drawNext = (): void => {
    if (!canDraw) return;
    setPressedAt(live.view.events.length);
    void intent('draw.next', { code: live.match.code }).then((a) => {
      setNote(a.ok ? null : problemText(a.code));
      if (!a.ok) setPressedAt(null);
    });
  };
  useSpaceKey(drawNext);
  return { canDraw, left, drawNext };
}

// The line under Draw next: how to draw, or why it waits (D13).
function drawHint(hostMode: boolean, canDraw: boolean, intervalMs: number): string {
  // "5 seconds" live, "15 minutes" in an asynchronous match.
  const interval = intervalText(intervalMs);
  if (!hostMode) {
    // One short sentence: the mode switch right under it is the way to draw by hand.
    return `Numbers are drawn every ${interval}.`;
  }
  return canDraw
    ? 'Press Draw next or the Space key.'
    : `Draw next opens ${interval} after the last number, as with timed draws.`;
}

interface ModeSwitchProps {
  readonly code: string;
  readonly settings: LiveState['match']['settings'];
  // The field's unit: seconds live, minutes in an asynchronous match (01 §5).
  readonly unitMs: number;
  // The match's shortest timed-draw interval (D12), from the server.
  readonly shortestMs: number;
  readonly onAnswer: (note: string | null) => void;
}

function ModeSwitch(props: ModeSwitchProps): ReactElement {
  const { code, settings, unitMs, shortestMs, onAnswer } = props;
  // The field's text, with a decimal point as everywhere else in the game (a number field
  // shows the browser's own decimal mark, "5,5" beside "every 5.5 seconds"); a comma is read too.
  const [amount, setAmount] = useState(String(settings.drawIntervalMs / unitMs));
  const intervalMs = (): number => Math.round(Number(amount.replace(',', '.')) * unitMs);
  const hostMode = settings.drawMode === 'host';
  const minutes = unitMs === 60_000;
  // D12: seconds below the shortest interval are not sent, nor minutes outside one minute to
  // a day (01 §5); the message says why.
  const problemOf = (intervalMs: number): string | null =>
    minutes ? minutesProblem(intervalMs / unitMs) : intervalProblem(intervalMs, shortestMs);
  const setMode = (mode: 'auto' | 'host', intervalMs?: number): void => {
    const problem = intervalMs === undefined ? null : problemOf(intervalMs);
    if (problem !== null) {
      onAnswer(problem);
      return;
    }
    const data = { code, mode, ...(intervalMs === undefined ? {} : { intervalMs }) };
    void intent('draw.setMode', data).then((a) => {
      onAnswer(a.ok ? null : problemText(a.code));
    });
  };
  // The interval field belongs to timed draws and shows only for them.
  return (
    <div className="sbr-stack">
      <DrawModeSwitch
        mode={hostMode ? 'host' : 'auto'}
        testIdPrefix="host-mode"
        onMode={(next) => {
          if (next === 'host') setMode('host');
          else setMode('auto', intervalMs());
        }}
      />
      {hostMode ? null : (
        <IntervalField
          minutes={minutes}
          value={amount}
          onChange={setAmount}
          onCommit={() => {
            setMode('auto', intervalMs());
          }}
        />
      )}
    </div>
  );
}

// The seconds between timed draws; sent when the field loses focus.
function IntervalField({
  minutes,
  value,
  onChange,
  onCommit,
}: {
  readonly minutes: boolean;
  readonly value: string;
  readonly onChange: (value: string) => void;
  readonly onCommit: () => void;
}): ReactElement {
  return (
    <label className="sbr-row">
      {minutes ? 'Minutes between timed draws' : 'Seconds between timed draws'}
      <input
        className="sk-input"
        style={{ width: '6rem' }}
        type="text"
        inputMode={minutes ? 'numeric' : 'decimal'}
        value={value}
        data-testid={minutes ? 'host-minutes' : 'host-seconds'}
        onChange={(e) => {
          onChange(e.target.value);
        }}
        onBlur={onCommit}
      />
    </label>
  );
}
