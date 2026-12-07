/**
 * @file   apps/web/src/game/BallMachine.tsx
 * @module web/game
 * @brief  The draw machine: a clear acrylic drum on a steel stand with a tube, drawn in SVG.
 *
 * Responsibility: pure decoration (aria-hidden), owner decision of 2026-12-06 ("A2"). One SVG, back
 *                 to front: a stage light, the floor shadow, the steel base, pillar and two arc
 *                 legs, the acrylic drum (glass, a thick rim with a thin white edge and two
 *                 specular arcs, thirteen balls in the column colours bouncing lightly in its lower
 *                 half), three clear spokes with clamps that turn (the steel hub does not), the
 *                 outlet and the clear tube on two posts. On every new draw one small ball drops
 *                 out of the outlet, rolls down the tube and jumps up to where the real ball
 *                 (./CurrentBall, set by ./ballMachine.css over the same box) grows. Everything
 *                 moves by transform and opacity from CSS, no script per frame, no bitmap.
 *                 The drawing's units are fixed (viewBox 330 x 212, the drum 164 wide); the box
 *                 scales it. The balls carry no text.
 * Depends on:     react, ../types (itemTone, columnTone), ./ballMachine.css
 * Used by:        ./ArenaBall
 * Spec:           docs/spec/01-game-design.md §13
 */
import type { CSSProperties, ReactElement } from 'react';

import { COLUMN_TONES, columnTone, itemTone } from '../types.js';
import './ballMachine.css';

// Where the thirteen balls rest in the drum's lower half (centre x, y in drawing units), in three
// rows that fit the curve; each one's hop, pace and start are fixed by its place, so every screen
// shows the same machine and nothing is random.
const BALL_SPOTS: readonly (readonly [number, number])[] = [
  [62, 105],
  [84, 105],
  [106, 105],
  [128, 105],
  [51, 124],
  [72, 124],
  [93, 124],
  [114, 124],
  [135, 124],
  [58.5, 143],
  [79.5, 143],
  [100.5, 143],
  [121.5, 143],
];

function hopOf(i: number): CSSProperties {
  return {
    '--hop': `${String(-(4 + (i % 4) * 2))}px`,
    '--sway': `${String(((i % 3) - 1) * 2)}px`,
    '--dur': `${(1.3 + (i % 5) * 0.23).toFixed(2)}s`,
    '--delay': `-${((i * 0.37) % 2).toFixed(2)}s`,
  } as CSSProperties;
}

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
      <path d="M8 84 Q-4 142 32 180" className="bm-leg" />
      <path d="M172 84 Q184 142 148 180" className="bm-leg" />
      <rect x="2" y="78" width="9" height="12" rx="3" fill="url(#bm-steel)" />
      <rect x="169" y="78" width="9" height="12" rx="3" fill="url(#bm-steel)" />
      <rect x="80" y="162" width="20" height="20" fill="url(#bm-steel)" />
      <path d="M14 198 L28 180 H152 L166 198 Z" fill="url(#bm-steel)" />
      <path d="M28 180.5 H152" className="bm-edge" />
    </g>
  );
}

// The drum: glass, rim, the balls, the turning spokes, the fixed hub.
function Drum({ whirl }: { readonly whirl: WhirlProps | null }): ReactElement {
  return (
    <g>
      <circle cx="90" cy="84" r="80" fill="url(#bm-glass)" />
      {BALL_SPOTS.map(([x, y], i) => (
        <circle
          key={`${String(x)}-${String(y)}`}
          className="machine-ball"
          cx={x}
          cy={y}
          r="10.5"
          fill={`url(#bm-${columnTone(i)})`}
          style={hopOf(i)}
        />
      ))}
      <g className="machine-spokes">
        {/* Urgency: in the last second of the speed window the spokes whirl once more (a visual
            cue only; the window itself is the server's). Restarts with every draw. */}
        <g
          key={whirl?.count}
          className={whirl === null ? undefined : 'machine-whirl'}
          style={
            whirl === null
              ? undefined
              : ({ '--win-ms': `${String(whirl.windowMs)}ms` } as CSSProperties)
          }
        >
          {[0, 120, 240].map((deg) => (
            <g key={deg} transform={`rotate(${String(deg)} 90 84)`}>
              <line x1="90" y1="84" x2="90" y2="12" className="bm-spoke" />
              <rect x="85" y="8" width="10" height="9" rx="2.5" fill="url(#bm-steel)" />
            </g>
          ))}
        </g>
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

// What the last second of the speed window needs: the draw it belongs to and the window's length.
interface WhirlProps {
  readonly count: number;
  readonly windowMs: number;
}

export function BallMachine({
  item,
  count,
  animate,
  urgentMs = null,
}: {
  // The newest draw, whose ball drops (undefined before the first draw).
  readonly item: number | undefined;
  // The number of draws so far: a new one restarts the drop.
  readonly count: number;
  readonly animate: boolean;
  // The speed window's length where someone taps (null: no urgency cue).
  readonly urgentMs?: number | null;
}): ReactElement {
  const whirl = urgentMs === null || item === undefined ? null : { count, windowMs: urgentMs };
  return (
    <svg
      className="machine"
      viewBox="0 0 330 212"
      aria-hidden="true"
      focusable="false"
      data-testid="ball-machine"
    >
      <Defs />
      <ellipse cx="150" cy="100" rx="150" ry="104" fill="url(#bm-glow)" />
      <Stand />
      <Drum whirl={whirl} />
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
