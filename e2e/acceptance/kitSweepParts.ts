/**
 * @file   e2e/acceptance/kitSweepParts.ts
 * @module e2e/acceptance
 * @brief  What the sweep is told is meant: text sizes and target sizes that follow their component.
 *
 * Responsibility: the kit probe's intended text sizes (the ball, the cells, the arena look's captions,
 *                 the type scale of 2026-12-06, a ranked row's name that gives way) and intended
 *                 target sizes (the 42 px cells of K18), each with its owner decision.
 * Depends on:     @seasonal/kit/testing (type)
 * Used by:        ./kitSweep
 * Spec:           docs/concepts/fit-audit.md §11; docs/concepts/arena-look.md
 */
import type { IntendedPart } from '@seasonal/kit/testing';

// Text whose size follows its component, outside the kit's four tokens (G1 speaks of the wide
// screens, which use them; phones and large fonts keep their screens): the ball's number and
// letter take their size from the ball so they stay inside it, and a card's numbers follow its
// cells, 16 px at least.
export const TEXT_SIZES: readonly IntendedPart[] = [
  {
    selector: '[data-testid="current-ball"] [class^="ball-"]',
    decision: 'owner decision of 2026-11-01',
  },
  { selector: '[data-testid^="owner-cell-"]', decision: 'owner decision of 2026-11-20' },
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
  // A ranked row's name that gives way so the row stays one line (apps/web/src/components/
  // useRowFit, its size set on the element): the name shrinks, never the points, down to its
  // floor of 0.875 rem, which the text floor still checks. A name at its usual size has none set
  // and stays on the scale.
  {
    selector:
      '.rank-row .rank-name[style*="font-size"], .rank-row .rank-name[style*="font-size"] *',
    decision: 'owner decisions of 2026-12-08 (picture review: one-line standings rows)',
  },
];

// The own card's cells under the chat strip on a wide page stay 42 px, so the board is whole;
// elsewhere a cell under 44 px is still a finding.
export const TARGETS: readonly IntendedPart[] = [
  {
    selector: '.sk-docked-main .wide [data-testid^="owner-cell-"]',
    decision: 'K18, owner decision of 2026-11-27',
  },
];
