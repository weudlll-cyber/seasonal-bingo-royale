/**
 * @file   e2e/acceptance/arenaMotion.ts
 * @module e2e/acceptance
 * @brief  The arena look's own motion, declared to the kit's sweep (owner decisions of 2026-12-05 and 2026-12-06).
 *
 * Responsibility: names what moves on purpose in a live match (docs/concepts/arena-look.md): the
 *                 draw machine's drum turns for ever and tumbles its balls (2026-12-07), a new draw's small
 *                 ball drops, rolls down the tube and jumps up, the real ball grows where it lands,
 *                 a won pattern's pill floats, a drawn number's ring pulses, a mark drops in as a
 *                 glossy ball and a row that moved up slides and glows; and the four ideas of the same day: the
 *                 cells one number from a pattern breathe and their pattern line pulses once, the
 *                 speed-window bar reddens in the last second, a won full
 *                 card or final lets small balls fall over the cards. Each is decoration or the
 *                 dressing of something already shown; none moves a part out of its place. The
 *                 sweep does not wait for these.
 * Depends on:     @seasonal/kit/testing (type)
 * Used by:        ./kitSweep
 * Spec:           docs/concepts/arena-look.md; docs/spec/01-game-design.md §13
 */
import type { IntendedMotion } from '@seasonal/kit/testing';

// What the first look (2026-12-05) already moved, kept for the parts that still do.
const SINCE_FIRST_LOOK = ['.pattern-won', '.sk-rank-row.is-moved'];

// The drum (2026-12-07): the turning spokes and the tumbling balls, moved by script.
const DRUM = ['.machine-spokes', '.machine-ball'];

// "A2" (2026-12-06): the draw (the small ball, the real ball landing) and a mark dropping into a
// cell.
const MACHINE = ['.machine-drop', '.ball-arrive', '[data-testid^="owner-cell-"]'];

// The four ideas (2026-12-06): one to go (the cells above breathe; the pattern line pulses), points
// count up (script, no CSS motion to declare), the window's urgency, ball rain.
const IDEAS = ['.pattern-rows li.is-togo', '.window-bar span', '.rain-ball'];

export const ARENA_MOTION: readonly IntendedMotion[] = [
  ...SINCE_FIRST_LOOK.map((selector) => ({ selector, decision: 'owner decision of 2026-12-05' })),
  ...[...MACHINE, ...IDEAS].map((selector) => ({
    selector,
    decision: 'owner decision of 2026-12-06',
  })),
  ...DRUM.map((selector) => ({ selector, decision: 'owner decision of 2026-12-07' })),
];
