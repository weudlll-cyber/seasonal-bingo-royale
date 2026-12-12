/**
 * @file   apps/web/src/components/SeasonShape.tsx
 * @module web
 * @brief  A season's mark as a plain shape, for a badge too small for the kit's drawing (01 §13).
 *
 * Responsibility: the badge on a small ball (a watched card's cell, about a third of the ball: 7 px
 *                 or so) cannot carry the kit's fine drawings (./SeasonIcon): their thin lines turn
 *                 into specks. These four shapes are solid and bold, one colour (the badge's ink),
 *                 and read at that size: Spring a flower of four petals, Summer a sun with its rays,
 *                 Autumn a leaf, Winter a snowflake of three crossing bars (owner decision of
 *                 2026-12-12). Named like the icon, so colour is never the only carrier of meaning.
 * Depends on:     react, ../types
 * Used by:        ./CellFace
 * Spec:           docs/spec/01-game-design.md §13
 */
import type { ReactElement } from 'react';

import type { Season } from '../types.js';

const NAMES: Readonly<Record<Season, string>> = {
  spring: 'Spring',
  summer: 'Summer',
  autumn: 'Autumn',
  winter: 'Winter',
};

// Four round petals; the middle stays solid.
const SPRING = (
  <>
    <circle cx="12" cy="6.5" r="5" />
    <circle cx="17.5" cy="12" r="5" />
    <circle cx="12" cy="17.5" r="5" />
    <circle cx="6.5" cy="12" r="5" />
    <rect x="8" y="8" width="8" height="8" />
  </>
);

// A disc with eight short, thick rays.
const SUMMER = (
  <>
    <circle cx="12" cy="12" r="6" />
    <path
      d="M12 1.5v3.5M12 19v3.5M1.5 12H5M19 12h3.5M4.6 4.6l2.5 2.5M16.9 16.9l2.5 2.5M4.6 19.4l2.5-2.5M16.9 7.1l2.5-2.5"
      strokeWidth="3"
      strokeLinecap="round"
      fill="none"
    />
  </>
);

// A pointed leaf with a stalk.
const AUTUMN = (
  <>
    <path d="M12 1.5C20 7 21 14.5 12 20.5 3 14.5 4 7 12 1.5Z" />
    <path d="M12 13v10" strokeWidth="3" strokeLinecap="round" fill="none" />
  </>
);

// Three bars through the middle.
const WINTER = (
  <path
    d="M12 2v20M3.3 7l17.4 10M3.3 17L20.7 7"
    strokeWidth="3.4"
    strokeLinecap="round"
    fill="none"
  />
);

const SHAPES: Readonly<Record<Season, ReactElement>> = {
  spring: SPRING,
  summer: SUMMER,
  autumn: AUTUMN,
  winter: WINTER,
};

// `size`: the box the shape fills, a share of its badge.
export function SeasonShape({
  season,
  size = '96%',
}: {
  readonly season: Season;
  readonly size?: string;
}): ReactElement {
  return (
    <svg
      role="img"
      aria-label={NAMES[season]}
      className="season-shape"
      data-sk-season={season}
      data-season={season}
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="currentColor"
      stroke="currentColor"
      strokeWidth="0"
      style={{ color: 'var(--sk-color-on-season)' }}
    >
      {SHAPES[season]}
    </svg>
  );
}
