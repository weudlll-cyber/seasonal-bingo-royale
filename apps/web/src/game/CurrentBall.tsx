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
 *                 shows when the ball has landed (after the machine's draw animation, owner
 *                 decision of 2026-12-07) and runs down to the window's end, which still counts
 *                 from the moment the number arrived; before the first draw it
 *                 says so, and in the pause between rounds it says "Round over" in place of
 *                 the last number (D21); at the end of the match the last number stays with
 *                 "Match over". Announced to screen readers.
 * Depends on:     react, ../components/SeasonIcon, ../types, ./ball.css
 * Used by:        ./MatchScreen
 * Spec:           docs/spec/01-game-design.md §5, §6, §7 (D21), §13
 */
import { useEffect, useState, type CSSProperties, type ReactElement } from 'react';

import { SeasonIcon } from '../components/SeasonIcon.js';
import { ballLabel, itemTone, seasonOfSymbol } from '../types.js';
import './ball.css';

interface CurrentBallProps {
  readonly draws: readonly number[];
  readonly speedWindowMs: number;
  // The draining speed-window bar; off where nobody taps (automatic marking).
  readonly showWindow?: boolean;
  readonly roundOver: boolean;
  // The match is over: its last number stays, with "Match over" instead of "Round over".
  readonly finished?: boolean;
  // The ball machine's draw animation: the ball is there at once (for a screen reader and the
  // tests) and only its picture grows at the end of the tube (./ballMachine.css).
  readonly arrive?: boolean;
  // How long that animation runs: the speed-window bar shows when the ball has landed.
  readonly arriveMs?: number;
}

export function CurrentBall(props: CurrentBallProps): ReactElement {
  const { draws, speedWindowMs, roundOver, finished = false, showWindow = true } = props;
  const item = draws.at(-1);
  const [shownAt, setShownAt] = useState(() => Date.now());
  useEffect(() => {
    setShownAt(Date.now());
  }, [item, draws.length]);
  // In the pause between rounds the last number is not shown as if the round still ran.
  if (item === undefined || (roundOver && !finished)) {
    return (
      <div className="ball ball--empty" data-testid="current-ball" aria-live="polite">
        {item === undefined ? 'Waiting for the first number' : 'Round over'}
      </div>
    );
  }
  const season = seasonOfSymbol(item);
  const [letter, number] = season === null ? ballLabel(item).split(' ') : [null, null];
  return (
    <div className="ball-wrap" aria-live="polite">
      <div
        key={draws.length}
        className={props.arrive === true ? 'ball sk-ball ball-arrive' : 'ball sk-ball'}
        data-testid="current-ball"
        data-item={item}
        data-tone={itemTone(item)}
        data-sk-face="tone"
        aria-label={ballLabel(item)}
      >
        {season === null ? (
          <>
            <span className="ball-letter">{letter}</span>
            <span className="ball-number">{number}</span>
          </>
        ) : (
          <>
            {/* The arena look shows the name on the disc, the icon where the name does not fit. */}
            <span className="ball-season-name" aria-hidden="true">
              {ballLabel(item)}
            </span>
            <span className="ball-season-icon">
              <SeasonIcon season={season} size="60%" />
            </span>
          </>
        )}
      </div>
      <BallNote
        finished={finished}
        windowMs={showWindow ? speedWindowMs : null}
        delayMs={arrivalMs(props)}
        drawKey={`${String(draws.length)}-${String(shownAt)}`}
      />
    </div>
  );
}

// How long the ball is on its way: the draw animation's length when it plays, else none.
const arrivalMs = (p: CurrentBallProps): number => (p.arrive === true ? (p.arriveMs ?? 0) : 0);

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

// The speed window as a bar: hidden while the ball is on its way, then full, emptying over what
// is left of the window, so it ends when the window ends (the window itself runs from the
// draw's arrival, as the server counts it). No animation means a static bar.
function WindowBar(props: { readonly ms: number; readonly delayMs: number }): ReactElement {
  const delay = Math.min(props.delayMs, props.ms);
  return (
    <div
      className="window-bar"
      role="presentation"
      data-delay={delay}
      style={{ '--win-delay': `${String(delay)}ms` } as CSSProperties}
    >
      <span style={{ '--win-ms': `${String(props.ms - delay)}ms` } as CSSProperties} />
    </div>
  );
}
