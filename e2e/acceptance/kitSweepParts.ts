/**
 * @file   e2e/acceptance/kitSweepParts.ts
 * @module e2e/acceptance
 * @brief  What the sweep is told is meant: text sizes and target sizes that follow their component.
 *
 * Responsibility: the kit probe's intended text sizes (the ball, the cards' numbers at the kit's
 *                 floor of 2026-12-08, the arena look's captions, the type scale of 2026-12-06),
 *                 each with its owner decision. No intended target sizes: every cell keeps the
 *                 kit's 44 px (the 42 px cells of K18 went on 2026-12-08, K155).
 * Depends on:     @seasonal/kit/testing (type)
 * Used by:        ./kitSweep
 * Spec:           docs/HOW-TO-CHECK.md "The sweep"; docs/concepts/arena-look.md
 */
import type { IntendedPart } from '@seasonal/kit/testing';

// Text whose size follows its component, outside the kit's four tokens (G1 speaks of the wide
// screens, which use them; phones and large fonts keep their screens): the ball's number and
// letter take their size from the ball so they stay inside it, and a card's numbers follow its
// cells down to the kit's text floor (every card, owner decision of 2026-12-08).
export const TEXT_SIZES: readonly IntendedPart[] = [
  {
    selector: '[data-testid="current-ball"] [class^="ball-"]',
    decision: 'owner decision of 2026-11-01',
  },
  {
    // A watched card's number is the text of its cell (a season cell wraps it beside its badge).
    selector: '[data-testid^="owner-cell-"], .watch-card [data-tone] span',
    decision: 'owner decision of 2026-12-08 (card numbers at the kit floor, K155)',
  },
  // The arena look's captions (the kit's `sk-caption`, K147) and small balls: 14 px at least (owner
  // decision of 2026-12-05).
  {
    selector: '.arena-look .sk-caption',
    decision: 'owner decision of 2026-12-05',
  },
  { selector: '.last-ball', decision: 'owner decision of 2026-12-05' },
  // The type scale (typeScale.css): titles 24-28 px, headings 18 px, secondary 15 px.
  {
    selector: [
      '.shell-main :is(h1, h2, h3, .sbr-muted, small, .sbr-tap-link, .interlude-lead)',
      '.shell-main :is(.sbr-muted, small) :is(span, a, strong, li)',
      '.shell-main form a',
      '.shell-main :is([data-testid^="host-"], [data-testid="registration"], [data-testid="arena-progress"]) :is(span, strong)',
    ].join(', '),
    decision: 'owner decision of 2026-12-06',
  },
];
