/**
 * @file   apps/web/src/game/BallMachine.tsx
 * @module web/game
 * @brief  The draw machine: a clear acrylic drum on a steel stand with a tube, drawn in SVG.
 *
 * Responsibility: pure decoration (aria-hidden), owner decision of 2026-12-06 ("A2"). One SVG, back
 *                 to front: a stage light, the floor shadow, the steel base, pillar and two arc
 *                 legs, the acrylic drum (glass, a thick rim with a thin white edge and two
 *                 specular arcs, eighteen balls in the column colours), three clear spokes with
 *                 clamps that turn with the drum (the steel hub does not), the outlet and the
 *                 clear tube on two posts. The drum turns and tumbles its balls (./drumSim, moved
 *                 by ./useDrumMotion, owner decision of 2026-12-07): calm between draws, wound up
 *                 before a draw. On every new draw one small ball drops out of the outlet, rolls
 *                 down the tube and jumps up to where the real ball (./CurrentBall, set by
 *                 ./ballMachine.css over the same box) grows; that flight is CSS. No bitmap.
 *                 The drawing's units are fixed (viewBox 330 x 212, the drum 164 wide); the box
 *                 scales it. The balls carry no text. The drum is turned by time, which no recording
 *                 pins, so the drawing carries the kit's `data-sk-volatile`: the kit's `capture` paints
 *                 it over and the screen bench (../bench) compares the rest of the screen pixel for pixel.
 * Depends on:     react, ../types (itemTone, columnTone), ../useReducedMotion, ./drumSim,
 *                 ./useDrumMotion, ./ballMachine.css
 * Used by:        ./ArenaBall
 * Spec:           docs/spec/01-game-design.md §13
 */
import { useEffect, useRef, type ReactElement, type RefObject } from 'react';

import { COLUMN_TONES, columnTone, itemTone } from '../types.js';
import { useReducedMotion } from '../useReducedMotion.js';
import { DRUM, startBalls } from './drumSim.js';
import { drawIsNear, useDrumMotion } from './useDrumMotion.js';
import './ballMachine.css';

// Where the balls start: at rest on the drum's floor, the same on every screen (./drumSim).
const START = startBalls();

// One glossy ball's colours: light at the upper left, the tone, a darker edge.
function ToneGradient({ tone }: { readonly tone: string }): ReactElement {
  return (
    <radialGradient id={`bm-${tone}`} data-tone={tone} cx="35%" cy="30%" r="75%">
      <stop offset="0" className="bm-light" />
      <stop offset="0.45" className="bm-tone" />
      <stop offset="1" className="bm-dark" />
    </radialGradient>
  );
}

function Defs(): ReactElement {
  return (
    <defs>
      <radialGradient id="bm-glow">
        <stop offset="0" className="bm-glow-a" />
        <stop offset="1" className="bm-glow-b" />
      </radialGradient>
      <radialGradient id="bm-shadow">
        <stop offset="0" className="bm-shadow-a" />
        <stop offset="1" className="bm-shadow-b" />
      </radialGradient>
      <linearGradient id="bm-steel" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" className="bm-steel-1" />
        <stop offset="0.35" className="bm-steel-2" />
        <stop offset="1" className="bm-steel-3" />
      </linearGradient>
      <radialGradient id="bm-hub" cx="35%" cy="30%" r="75%">
        <stop offset="0" className="bm-hub-1" />
        <stop offset="0.5" className="bm-hub-2" />
        <stop offset="1" className="bm-hub-3" />
      </radialGradient>
      <radialGradient id="bm-glass" cx="30%" cy="24%" r="80%">
        <stop offset="0" className="bm-glass-a" />
        <stop offset="1" className="bm-glass-b" />
      </radialGradient>
      <linearGradient id="bm-tube" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" className="bm-tube-a" />
        <stop offset="1" className="bm-tube-b" />
      </linearGradient>
      {COLUMN_TONES.map((tone) => (
        <ToneGradient key={tone} tone={tone} />
      ))}
    </defs>
  );
}

// The stand: floor shadow, base, pillar, the two arc legs from the drum's axle mounts.
function Stand(): ReactElement {
  return (
    <g>
      <ellipse cx="170" cy="206" rx="158" ry="5.5" fill="url(#bm-shadow)" />
      {/* The left leg's control point lies inside the viewBox (x 0, not -4): the browser bounds a path by
          its control points, and a drawing past its box counts as a cut root in the kit's probe. */}
      <path d="M8 84 Q0 142 32 180" className="bm-leg" />
      <path d="M172 84 Q184 142 148 180" className="bm-leg" />
      <rect x="2" y="78" width="9" height="12" rx="3" fill="url(#bm-steel)" />
      <rect x="169" y="78" width="9" height="12" rx="3" fill="url(#bm-steel)" />
      <rect x="80" y="162" width="20" height="20" fill="url(#bm-steel)" />
      <path d="M14 198 L28 180 H152 L166 198 Z" fill="url(#bm-steel)" />
      <path d="M28 180.5 H152" className="bm-edge" />
    </g>
  );
}

// The drum: glass, rim, the balls, the turning spokes, the fixed hub. The balls' centres and
// the spokes' turn are written each frame by ./useDrumMotion through these refs.
function Drum({
  balls,
  spokes,
}: {
  readonly balls: RefObject<(SVGCircleElement | null)[]>;
  readonly spokes: RefObject<SVGGElement | null>;
}): ReactElement {
  return (
    <g>
      <circle cx="90" cy="84" r="80" fill="url(#bm-glass)" />
      {START.map((ball, i) => (
        <circle
          // The balls never change order: the index is their identity.
          key={i}
          ref={(node) => {
            balls.current[i] = node;
          }}
          className="machine-ball"
          cx={ball.x}
          cy={ball.y}
          r={DRUM.ball}
          fill={`url(#bm-${columnTone(i)})`}
        />
      ))}
      <g ref={spokes} className="machine-spokes">
        {[0, 120, 240].map((deg) => (
          <g key={deg} transform={`rotate(${String(deg)} 90 84)`}>
            <line x1="90" y1="84" x2="90" y2="12" className="bm-spoke" />
            <rect x="85" y="8" width="10" height="9" rx="2.5" fill="url(#bm-steel)" />
          </g>
        ))}
      </g>
      <circle cx="90" cy="84" r="76" className="bm-rim" />
      <circle cx="90" cy="84" r="81.5" className="bm-edge-ring" />
      <path d="M31 53 A66 66 0 0 1 72 21" className="bm-arc" />
      <path d="M140.6 41.6 A66 66 0 0 1 152 61.4" className="bm-arc bm-arc-small" />
      <circle cx="90" cy="84" r="11" fill="url(#bm-hub)" />
      <circle cx="90" cy="84" r="3.5" className="bm-pin" />
    </g>
  );
}

// The outlet at the drum's lower right and the clear tube on two posts.
function Tube(): ReactElement {
  return (
    <g>
      <rect x="219" y="177" width="8" height="27" rx="2" fill="url(#bm-steel)" />
      <rect x="286" y="187" width="8" height="17" rx="2" fill="url(#bm-steel)" />
      <path d="M150 146 C172 160 212 176 316 184" className="bm-tube" stroke="url(#bm-tube)" />
      <path d="M150 139 C172 153 212 169 316 177" className="bm-tube-edge" />
      <circle cx="316" cy="184" r="8.5" className="bm-tube-end" />
      <circle cx="146" cy="143" r="9" fill="url(#bm-steel)" />
    </g>
  );
}

export function BallMachine({
  item,
  count,
  animate,
  urgentMs = null,
  gapMs = null,
  afterFit = false,
}: {
  // The newest draw, whose ball drops (undefined before the first draw).
  readonly item: number | undefined;
  // The number of draws so far: a new one restarts the drop.
  readonly count: number;
  readonly animate: boolean;
  // The speed window's length where someone taps (null: none shown).
  readonly urgentMs?: number | null;
  // The gap to the next timed draw (null: the host draws, or no draw is coming).
  readonly gapMs?: number | null;
  // The machine stands on a fitted screen: its drum turns after the fit has settled.
  readonly afterFit?: boolean;
}): ReactElement {
  const svg = useRef<SVGSVGElement | null>(null);
  const spokes = useRef<SVGGElement | null>(null);
  const balls = useRef<(SVGCircleElement | null)[]>([]);
  // When the newest draw arrived here; the drum winds up as the next one nears (./useDrumMotion).
  const arrivedAt = useRef(0);
  useEffect(() => {
    arrivedAt.current = performance.now();
  }, [count]);
  const fast = useRef<(now: number) => boolean>(() => false);
  useEffect(() => {
    fast.current = (now: number) =>
      item !== undefined && drawIsNear(now - arrivedAt.current, gapMs, urgentMs);
  }, [item, gapMs, urgentMs]);
  useDrumMotion({ svg, spokes, balls, fast, afterFit }, useReducedMotion());
  return (
    <svg
      ref={svg}
      className="machine"
      viewBox="0 0 330 212"
      aria-hidden="true"
      focusable="false"
      data-testid="ball-machine"
      data-sk-volatile
    >
      <Defs />
      {/* The stage glow lies inside the viewBox (top edge at 0, not 4 units above it): no part of
          the drawing reaches past its box, which the kit's probe counts as a cut root. */}
      <ellipse cx="150" cy="100" rx="150" ry="100" fill="url(#bm-glow)" />
      <Stand />
      <Drum balls={balls} spokes={spokes} />
      <Tube />
      {animate && item !== undefined ? (
        <g key={count} className="machine-drop" data-tone={itemTone(item)}>
          <circle cx="150" cy="146" r="7" fill={`url(#bm-${itemTone(item)})`} />
          <circle cx="147.5" cy="143.5" r="2" className="bm-gleam" />
        </g>
      ) : null}
    </svg>
  );
}
