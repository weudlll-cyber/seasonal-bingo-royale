/**
 * @file   e2e/acceptance/arenaMotion.ts
 * @module e2e/acceptance
 * @brief  The arena look's own motion, declared to the kit's sweep (owner decisions of 2026-12-05 and 2026-12-06).
 *
 * Responsibility: names what moves on purpose in a live match (docs/concepts/arena-look.md): the
 *                 draw machine's spokes turn for ever and its balls hop lightly, a new draw's small
 *                 ball drops, rolls down the tube and jumps up, the real ball grows where it lands,
 *                 a won pattern's pill floats, a drawn number's ring pulses, a mark drops in as a
 *                 glossy ball and a row that moved up slides and glows. Each is decoration or the
 *                 dressing of something already shown; none moves a part out of its place. The
 *                 sweep does not wait for these.
 * Depends on:     @seasonal/kit/testing (type)
 * Used by:        ./kitSweep
 * Spec:           docs/concepts/arena-look.md; docs/spec/01-game-design.md §13
 */
import type { IntendedMotion } from '@seasonal/kit/testing';

// What the first look (2026-12-05) already moved, kept for the parts that still do.
const SINCE_FIRST_LOOK = ['.pattern-won', '.rank-row.is-moved'];

// "A2" (2026-12-06): the turning spokes, the bouncing balls, the draw (the small ball, the real
// ball landing) and a mark dropping into a cell.
const MACHINE = [
  '.machine-spokes',
  '.machine-ball',
  '.machine-drop',
  '.ball-arrive',
  '[data-testid^="owner-cell-"]',
];

export const ARENA_MOTION: readonly IntendedMotion[] = [
  ...SINCE_FIRST_LOOK.map((selector) => ({ selector, decision: 'owner decision of 2026-12-05' })),
  ...MACHINE.map((selector) => ({ selector, decision: 'owner decision of 2026-12-06' })),
];
