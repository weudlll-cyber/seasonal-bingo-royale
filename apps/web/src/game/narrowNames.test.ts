/**
 * @file   apps/web/src/game/narrowNames.test.ts
 * @module web/game
 * @brief  Names on a narrow window (1024x600, owner decision of 2026-12-23, kit K177).
 *
 * Responsibility: the host console's standings during a round give way like the standings between
 *                 rounds (a name keeps at least its first 10 characters and ends in "..." past
 *                 them, so the grid fits its box), and the player's name in the result's right
 *                 column does the same. jsdom lays nothing out: the pictures at 1024x600 are the
 *                 proof of the sizes, this keeps the two rules from being lost.
 * Depends on:     node:fs, ./widePanels.css, ../components/matchSide.css
 * Spec:           docs/HOW-TO-CHECK.md "Review pictures and compare"
 */
import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

const css = (file: string): string => readFileSync(new URL(file, import.meta.url), 'utf8');

describe('names that do not fit', () => {
  it('end in an ellipsis after 10 characters in the host console standings of a round', () => {
    const panels = css('./widePanels.css');
    const rule = /\.wide-console--round \.wide-col \.standings-panel \.rank-name \{([^}]*)\}/.exec(
      panels,
    )?.[1];
    expect(rule).toContain('min-width: min(var(--name-floor, 0px), var(--name-room))');
    expect(rule).toContain('text-overflow: ellipsis');
    expect(panels).toContain('--name-room: max(11ch,');
  });

  it("end in an ellipsis after 10 characters in the result's own status", () => {
    const rule = /\.wide \.owner-status-head > strong \{([^}]*)\}/.exec(
      css('../components/matchSide.css'),
    )?.[1];
    expect(rule).toContain('min-width: min(11ch, 100%)');
    expect(rule).toContain('text-overflow: ellipsis');
    expect(rule).toContain('white-space: nowrap');
  });
});
