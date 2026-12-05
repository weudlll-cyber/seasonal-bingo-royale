/**
 * @file   apps/web/src/game/BallMachine.tsx
 * @module web/game
 * @brief  The ball machine: a glass globe with tumbling balls, a funnel, a tube and a base.
 *
 * Responsibility: pure decoration (aria-hidden). About fifteen small balls in the five column
 *                 tones tumble slowly inside the globe (CSS transforms only, ./ballMachine.css);
 *                 on every new draw one small ball in the draw's tone drops through the funnel
 *                 and rolls along the tube, then the real ball (./CurrentBall, beside the globe)
 *                 grows at the tube's end. No clock and no script per frame.
 * Depends on:     react, ../types (itemTone, columnTone), ./ballMachine.css
 * Used by:        ./ArenaBall
 * Spec:           docs/spec/01-game-design.md §13
 */
import type { CSSProperties, ReactElement } from 'react';

import { columnTone, itemTone } from '../types.js';
import './ballMachine.css';

// How many balls tumble in the globe.
const GLOBE_BALLS = 15;
const GOLDEN_ANGLE = 2.39996;

// Where a ball rests in the globe and how it drifts (all fixed by its number, so every screen
// shows the same machine and nothing is drawn at random): a spiral about the globe's centre,
// the drift's size, direction and pace varying with the number.
function tumbleOf(i: number): CSSProperties {
  const radius = Math.sqrt((i + 0.5) / GLOBE_BALLS) * 0.34;
  const angle = i * GOLDEN_ANGLE;
  const drift = 0.05 + 0.02 * (i % 3);
  const toward = angle + Math.PI;
  return {
    '--x': `${String(Math.round((0.4 + radius * Math.cos(angle)) * 100))}%`,
    '--y': `${String(Math.round((0.4 + radius * Math.sin(angle)) * 100))}%`,
    '--dx': `calc(var(--g) * ${(drift * Math.cos(toward)).toFixed(3)})`,
    '--dy': `calc(var(--g) * ${(drift * Math.sin(toward)).toFixed(3)})`,
    '--dur': `${String(7 + (i % 5))}s`,
    '--delay': `-${String((i * 1.3) % 7)}s`,
  } as CSSProperties;
}

export function BallMachine({
  item,
  count,
  animate,
}: {
  // The newest draw, whose ball drops (undefined before the first draw).
  readonly item: number | undefined;
  // The number of draws so far: a new one restarts the drop.
  readonly count: number;
  readonly animate: boolean;
}): ReactElement {
  return (
    <div className="machine" aria-hidden="true" data-testid="ball-machine">
      <div className="machine-globe">
        {Array.from({ length: GLOBE_BALLS }, (_, i) => (
          <i key={i} className="machine-ball" data-tone={columnTone(i)} style={tumbleOf(i)} />
        ))}
      </div>
      <div className="machine-funnel" />
      <div className="machine-tube" />
      <div className="machine-cap" />
      <div className="machine-base" />
      {animate && item !== undefined ? (
        <i key={count} className="machine-drop" data-tone={itemTone(item)} />
      ) : null}
    </div>
  );
}
