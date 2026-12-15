/**
 * @file   apps/web/src/game/CurrentBall.tsx
 * @module web/game
 * @brief  The current number, large, with its letter ("G 52") or its season icon (D7).
 *
 * Responsibility: show the latest draw of the round as a ball (the kit's glossy ball, `sk-ball`
 *                 with face "tone", K146: its letter and number on its colour, or the season's
 *                 name, or its icon where
 *                 the name does not fit; it grows where the small ball of the draw machine lands,
 *                 `arrive`; no animation under reduced motion), with
 *                 a speed-window bar (none under automatic marking, where nobody taps) that
 *                 shows when the ball has landed (`waitMs`, ./useLanding) and runs the whole
 *                 window from there, as the server counts it (01 §6, owner decision of
 *                 2026-12-07); mounted once per draw, and counted from when the draw reached
 *                 the page (`startAt`, ./useStartedAt; measured 2026-12-08), shorter by how late
 *                 the update came (`lateMs`), so it ends with the server's window; before the first draw it
 *                 says so, and in the pause between rounds it says "Round over" in place of
 *                 the last number (D21); at the end of the match the last number stays with
 *                 "Match over". Announced to screen readers when the ball has landed.
 * Depends on:     react, ../components/SeasonIcon, ../types, ../useReducedMotion, ./useStartedAt,
 *                 ./ball.css
 * Used by:        ./MatchScreen
 * Spec:           docs/spec/01-game-design.md §5, §6, §7 (D21), §13
 */
import { useEffect, useRef, useState, type CSSProperties, type ReactElement } from 'react';

import { SeasonIcon } from '../components/SeasonIcon.js';
import { ballLabel, itemTone, seasonOfSymbol } from '../types.js';
import { useReducedMotion } from '../useReducedMotion.js';
import { useStartedAt } from './useStartedAt.js';
import './ball.css';

interface CurrentBallProps {
  readonly draws: readonly number[];
  readonly speedWindowMs: number;
  // The draining speed-window bar; off where nobody taps (automatic marking).
  readonly showWindow?: boolean;
  readonly roundOver: boolean;
  // The match is over: its last number stays, with "Match over" instead of "Round over".
  readonly finished?: boolean;
  // The ball machine's draw animation: the ball is there at once (for the tests) and only its
  // picture grows at the end of the tube (./ballMachine.css).
  readonly arrive?: boolean;
  // How long after the draw the ball lands (./useLanding): the speed-window bar waits that long,
  // then runs the whole window (01 §6). 0 for a draw that was already there.
  readonly waitMs?: number;
  // The ball has landed: only then does the screen reader hear the number (default: yes).
  readonly landed?: boolean;
  // When a fresh draw reached the page (performance.now()): its flight and bar count from there
  // (./useStartedAt). None for a draw that was already there.
  readonly startAt?: number | undefined;
  // How much later the ball lands here than on the server (./useLanding `lateMs`): the bar
  // runs that much shorter and ends with the server's window (2026-12-08).
  readonly lateMs?: number;
  // The ball stands on a fitted screen: its flight waits for the kit's `sk-after-fit` (K184).
  readonly afterFit?: boolean;
}

// The flight of a new draw; on a fitted screen it waits, paused, until the fit has settled (the
// kit's class: `data-sk-fit-scale` is set before the screen's first paint), then runs from its first frame.
function arriveClass(arrive: boolean, afterFit: boolean): string {
  if (!arrive) return 'ball sk-ball';
  return afterFit ? 'ball sk-ball ball-arrive sk-after-fit' : 'ball sk-ball ball-arrive';
}

export function CurrentBall(props: CurrentBallProps): ReactElement {
  const { draws, speedWindowMs, roundOver, finished = false, showWindow = true } = props;
  const item = draws.at(-1);
  const drawKey = `${String(draws.length)}-${String(item)}`;
  const wrap = useRef<HTMLDivElement>(null);
  useStartedAt(wrap, drawKey, props.startAt);
  // In the pause between rounds the last number is not shown as if the round still ran.
  if (item === undefined || (roundOver && !finished)) {
    return (
      <div className="ball ball--empty" data-testid="current-ball" aria-live="polite">
        {item === undefined ? 'Waiting for the first number' : 'Round over'}
      </div>
    );
  }
  return (
    <div className="ball-wrap" ref={wrap}>
      {/* The number is announced when its ball has landed (01 §6, 2026-12-07). */}
      <span className="sk-visually-hidden" aria-live="polite">
        {props.landed === false ? '' : ballLabel(item)}
      </span>
      <div
        key={draws.length}
        className={arriveClass(props.arrive === true, props.afterFit === true)}
        data-testid="current-ball"
        data-item={item}
        data-tone={itemTone(item)}
        data-sk-face="tone"
        aria-hidden="true"
      >
        <BallFace item={item} />
      </div>
      <BallNote
        finished={finished}
        windowMs={showWindow ? Math.max(0, speedWindowMs - (props.lateMs ?? 0)) : null}
        delayMs={props.waitMs ?? 0}
        drawKey={drawKey}
      />
    </div>
  );
}

// The ball's face: letter and number, or the season's name and icon.
function BallFace({ item }: { readonly item: number }): ReactElement {
  const season = seasonOfSymbol(item);
  if (season === null) {
    const [letter, number] = ballLabel(item).split(' ');
    return (
      <>
        <span className="ball-letter">{letter}</span>
        <span className="ball-number">{number}</span>
      </>
    );
  }
  return (
    <>
      {/* The arena look shows the name on the disc, the icon where the name does not fit. */}
      <span className="ball-season-name">{ballLabel(item)}</span>
      <span className="ball-season-icon">
        <SeasonIcon season={season} size="60%" />
      </span>
    </>
  );
}

// Under the ball: "Match over" at the end, else the speed-window bar for each new number
// (`windowMs` null where nobody taps), shown once the ball has landed (`delayMs`).
function BallNote(props: {
  readonly finished: boolean;
  readonly windowMs: number | null;
  readonly delayMs: number;
  readonly drawKey: string;
}): ReactElement | null {
  if (props.finished) return <p className="sbr-muted ball-note">Match over</p>;
  if (props.windowMs === null) return null;
  return <WindowBar key={props.drawKey} ms={props.windowMs} delayMs={props.delayMs} />;
}

// Whether the bar is emptying now, for the played match's frame sequences (kit K171): from the
// landing for the window; never under reduced motion, where it stands still.
function useEmptying(ms: number, delayMs: number): boolean {
  const reduced = useReducedMotion();
  const [moving, setMoving] = useState(false);
  useEffect(() => {
    if (reduced) return undefined;
    const start = window.setTimeout(() => {
      setMoving(true);
    }, delayMs);
    const stop = window.setTimeout(() => {
      setMoving(false);
    }, delayMs + ms);
    return () => {
      window.clearTimeout(start);
      window.clearTimeout(stop);
    };
  }, [ms, delayMs, reduced]);
  return moving;
}

// The speed window as a bar: hidden while the ball is on its way, then full, emptying over the
// whole window, which opens at the landing as the server counts it (01 §6, owner decision of
// 2026-12-07). No animation means a static bar.
function WindowBar(props: { readonly ms: number; readonly delayMs: number }): ReactElement {
  const moving = useEmptying(props.ms, props.delayMs);
  const win = `${String(props.ms)}ms`;
  return (
    <div
      className="window-bar"
      data-sk-motion={moving ? '' : undefined}
      role="presentation"
      data-delay={props.delayMs}
      // The window's length on the bar too: it leaves when the window has ended (./ball.css).
      style={{ '--win-delay': `${String(props.delayMs)}ms`, '--win-ms': win } as CSSProperties}
    >
      <span style={{ '--win-ms': win } as CSSProperties} />
    </div>
  );
}
