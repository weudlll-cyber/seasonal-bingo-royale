/**
 * @file   e2e/acceptance/arenaMotion.ts
 * @module e2e/acceptance
 * @brief  The arena look's own motion, declared to the kit's sweep (owner decision of 2026-12-05).
 *
 * Responsibility: names what moves on purpose in a live match (docs/concepts/arena-look.md): the
 *                 globe's balls tumble for ever, a new draw's ball drops and rolls, the real ball
 *                 grows, a won pattern's pill floats, a drawn number's ring pulses and a row that
 *                 moved up slides. Each is decoration or the dressing of something already shown;
 *                 none moves a part out of its place. The sweep does not wait for these.
 * Depends on:     @seasonal/kit/testing (type)
 * Used by:        ./kitSweep
 * Spec:           docs/concepts/arena-look.md; docs/spec/01-game-design.md §13
 */
import type { IntendedMotion } from '@seasonal/kit/testing';

export const ARENA_MOTION: readonly IntendedMotion[] = [
  '.machine-ball',
  '.machine-drop',
  '.ball-arrive',
  '.pattern-won',
  '.rank-row.is-moved',
  '[data-testid^="owner-cell-"]',
].map((selector) => ({ selector, decision: 'owner decision of 2026-12-05' }));
