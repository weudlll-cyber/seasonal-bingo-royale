/**
 * @file   apps/web/src/game/useDrumMotion.ts
 * @module web/game
 * @brief  Runs the draw machine's drum (./drumSim) frame by frame and moves its SVG parts.
 *
 * Responsibility: one requestAnimationFrame loop per machine that steps the simulation and
 *                 writes the balls' centres and the spokes' turn straight into the SVG (no React
 *                 render per frame). The drum turns calmly and winds up while `fast` says a draw
 *                 is near (read each frame, so it follows the latest props); while it spins fast
 *                 the SVG carries data-sk-motion (the played match, kit K171). Under reduced
 *                 motion the drum only turns slowly and the balls rest. The loop stops while the machine
 *                 is off screen or the tab is hidden, and where the browser has no animation
 *                 frames (tests). On a fitted screen (`afterFit`) it starts only once the kit has
 *                 marked the fitted root `data-sk-fit-scale` (kit v0.64.1, K184), as the kit's
 *                 `sk-after-fit` class does for the CSS animations: it never turns while the fit
 *                 still restyles the screen.
 * Depends on:     react, ./drumSim
 * Used by:        ./BallMachine
 * Spec:           docs/spec/01-game-design.md §13
 */
import { useEffect, type RefObject } from 'react';

import { CALM_OMEGA, createDrum, DRUM, FAST_OMEGA, stepDrum, type DrumState } from './drumSim.js';

export interface DrumParts {
  readonly svg: RefObject<SVGSVGElement | null>;
  readonly spokes: RefObject<SVGGElement | null>;
  readonly balls: RefObject<(SVGCircleElement | null)[]>;
  // Whether a draw is near, at the time given (performance.now()).
  readonly fast: RefObject<(now: number) => boolean>;
  // The machine stands on a fitted screen: it turns only after the fit has settled.
  readonly afterFit?: boolean;
}

// How long the drum spins fast before a timed draw, after any draw (the ball leaving the outlet),
// and in the speed window's last second (where the host's next draw comes after it).
export const WIND_UP_MS = 1_500;
const LEAVE_MS = 600;
const WINDOW_END_MS = 1_000;

// Whether the drum spins fast `since` ms after the last draw: before the next timed draw (`gapMs`
// after the last; a late draw does not keep it spinning), as the drawn ball leaves, and in the last
// second of the speed window (`windowMs`). Null: no fixed gap, or no window shown.
export function drawIsNear(since: number, gapMs: number | null, windowMs: number | null): boolean {
  if (since < LEAVE_MS) return true;
  if (gapMs !== null && since >= gapMs - WIND_UP_MS && since < gapMs + WINDOW_END_MS) return true;
  return windowMs !== null && since >= windowMs - WINDOW_END_MS && since < windowMs;
}

// Reduced motion: the drum turns at a third of its calm speed and nothing tumbles.
const REDUCED_OMEGA = CALM_OMEGA / 3;

function paint(drum: DrumState, parts: DrumParts): void {
  const deg = (drum.angle * 180) / Math.PI;
  parts.spokes.current?.setAttribute(
    'transform',
    `rotate(${deg.toFixed(2)} ${String(DRUM.cx)} ${String(DRUM.cy)})`,
  );
  drum.balls.forEach((ball, i) => {
    const circle = parts.balls.current[i];
    circle?.setAttribute('cx', ball.x.toFixed(2));
    circle?.setAttribute('cy', ball.y.toFixed(2));
  });
}

// One frame: the simulation, or under reduced motion the slow turn alone.
function advance(drum: DrumState, seconds: number, reduced: boolean, fast: boolean): void {
  if (!reduced) {
    stepDrum(drum, seconds, fast ? FAST_OMEGA : CALM_OMEGA);
    return;
  }
  drum.omega = REDUCED_OMEGA;
  drum.angle = (drum.angle + REDUCED_OMEGA * seconds) % (2 * Math.PI);
}

// Runs `run` when `node` stands in a screen the kit has fitted (`data-sk-fit-scale`, set before the
// screen's first paint and never removed); at once if it already does, or if the screen has no fit
// (`needed` false). Returns the way to stop waiting.
function whenFitted(node: Element, run: () => void, needed: boolean): () => void {
  const mark = '[data-sk-fit-scale]';
  if (!needed || node.closest(mark) !== null) {
    run();
    return () => undefined;
  }
  const watch = new MutationObserver(() => {
    if (node.closest(mark) === null) return;
    watch.disconnect();
    run();
  });
  watch.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-sk-fit-scale'],
    subtree: true,
  });
  return () => {
    watch.disconnect();
  };
}

export function useDrumMotion(parts: DrumParts, reduced: boolean): void {
  const { svg, spokes, balls, fast, afterFit = false } = parts;
  useEffect(() => {
    const own = { svg, spokes, balls, fast };
    const node = svg.current;
    if (node === null || typeof window.requestAnimationFrame !== 'function') return undefined;
    const drum = createDrum();
    let onScreen = true;
    let fitted = false;
    let frame = 0;
    let last = 0;
    const tick = (now: number): void => {
      frame = 0;
      const spinning = fast.current(now);
      advance(drum, last === 0 ? 0 : (now - last) / 1000, reduced, spinning);
      node.toggleAttribute('data-sk-motion', spinning && !reduced);
      last = now;
      paint(drum, own);
      start();
    };
    // Runs only while the machine is on screen and the tab is shown; a pause restarts the clock.
    function start(): void {
      if (frame !== 0 || !fitted || !onScreen || document.hidden) return;
      frame = window.requestAnimationFrame(tick);
    }
    function stop(): void {
      if (frame !== 0) window.cancelAnimationFrame(frame);
      frame = 0;
      last = 0;
      node?.removeAttribute('data-sk-motion');
    }
    const onVisibility = (): void => {
      if (document.hidden) stop();
      else start();
    };
    document.addEventListener('visibilitychange', onVisibility);
    const seen =
      typeof IntersectionObserver === 'function'
        ? new IntersectionObserver(([entry]) => {
            onScreen = entry?.isIntersecting ?? true;
            if (onScreen) start();
            else stop();
          })
        : null;
    seen?.observe(node);
    paint(drum, own);
    const begin = (): void => {
      fitted = true;
      start();
    };
    const unwait = whenFitted(node, begin, afterFit);
    return () => {
      unwait();
      stop();
      seen?.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [svg, spokes, balls, fast, afterFit, reduced]);
}
