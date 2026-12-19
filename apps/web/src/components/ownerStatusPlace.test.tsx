// @vitest-environment jsdom
/**
 * @file   apps/web/src/components/ownerStatusPlace.test.tsx
 * @module web/components
 * @brief  The owner's short status is the large place and one body block, side by side.
 *
 * Responsibility: the place ("11th") and the rest of the status are two siblings, so the place can
 *                 stand beside the body (./matchSide.css; the CSS is read in ./ownerStatusFloors.test).
 * Depends on:     @testing-library/react, ./OwnerStatusPanel, ../test/quickTestFixture
 * Spec:           docs/concepts/arena-look.md "Where a part stops shrinking or growing"
 */
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { SEASON_EFFECTS } from '../test/quickTestFixture.js';
import { OwnerStatusPanel } from './OwnerStatusPanel.js';

afterEach(cleanup);

const RULES = {
  effectSeasons: {},
  seasonEffects: SEASON_EFFECTS,
  seasonCompletePoints: 300,
} as const;

describe('the short owner status', () => {
  it('has the large place and the status body side by side', () => {
    render(
      <OwnerStatusPanel
        accountId="owner-01"
        points={120}
        rank={11}
        status={null}
        rules={RULES}
        showSeasons={false}
        outInCut={null}
        shieldSaves={[]}
        short
      />,
    );
    const panel = screen.getByTestId('owner-status-owner-01');
    const kids = [...panel.children].map((c) => c.className);
    expect(kids).toEqual(['place-big', 'owner-status-body']);
  });
});
