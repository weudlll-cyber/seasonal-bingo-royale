// @vitest-environment jsdom
/**
 * @file   apps/web/src/components/scrollRegions.test.tsx
 * @module web
 * @brief  The regions that scroll on their own are a tab stop while they scroll and have a name.
 *
 * Responsibility: the website sweep's axe rule `scrollable-region-focusable` (WCAG 2.1.1) found
 *                 the drawn numbers (results screens, interludes) and the standings list
 *                 (interlude, console round) scrolling inside the arena without a way for a
 *                 keyboard to reach them (docs/concepts/arena-look.md "The scroll rule of 2026-12-10"). The drawn numbers
 *                 are a named region and a tab stop; the standings stay a named list inside the
 *                 kit's panel body, which is the named tab stop; under the docked
 *                 chat the status panel scrolls too (the same). The patterns panel never scrolls
 *                 and is no tab stop (owner decision of 2026-12-07). The stop is the kit's
 *                 (`useScrollTabStop`, K291 draws its ring by `data-sk-scroll-stop`); a test box
 *                 scrolls where ../test/scrollingBoxes says so.
 * Depends on:     @testing-library/react, ./DrawTicker, ./Standings, ./PatternsPanel, ./PlayerPills, ./Playback (PrizeList),
 *                 ./OwnerStatusPanel, ../playback, ../test/quickTestFixture, ../test/scrollingBoxes
 * Spec:           docs/concepts/arena-look.md "The scroll rule of 2026-12-10"; WCAG 2.1.1
 */
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { DrawTicker } from './DrawTicker.js';
import { OwnerStatusPanel } from './OwnerStatusPanel.js';
import { PatternsPanel } from './PatternsPanel.js';
import { PrizeList } from './Playback.js';
import { PlayerPills } from './PlayerPills.js';
import { Standings } from './Standings.js';
import { playbackAt } from '../playback.js';
import { royaleFixture, SEASON_EFFECTS } from '../test/quickTestFixture.js';
import { boxesRest, boxesScroll } from '../test/scrollingBoxes.js';

beforeEach(boxesScroll);
afterEach(() => {
  cleanup();
  boxesRest();
});

const RULES = {
  effectSeasons: { multiplier: 'summer', growth: 'spring', shield: 'winter' },
  seasonEffects: SEASON_EFFECTS,
  seasonCompletePoints: 300,
} as const;

describe('regions that scroll on their own', () => {
  it('the drawn numbers are a named region a keyboard can reach', () => {
    render(<DrawTicker draws={[5, 31, 52]} speedWindowMs={3_000} />);
    const region = screen.getByRole('region', { name: 'Drawn numbers' });
    expect(region).toBe(screen.getByTestId('draw-ticker'));
    expect(region.getAttribute('tabindex')).toBe('0');
    expect(region.hasAttribute('data-sk-scroll-stop')).toBe(true);
  });

  // The only list on an open match's screens that may scroll (owner decision of 2026-12-10).
  it('the players of an open match are a named list a keyboard can reach', () => {
    render(
      <PlayerPills testId="waiting-players">
        <li>bot-01</li>
        <li>bot-02</li>
      </PlayerPills>,
    );
    const list = screen.getByRole('list', { name: 'Players' });
    expect(list).toBe(screen.getByTestId('waiting-players'));
    expect(list.getAttribute('tabindex')).toBe('0');
    expect(list.hasAttribute('data-sk-scroll-stop')).toBe(true);
    expect(list.classList.contains('sk-scroll-box')).toBe(true);
  });

  // The patterns never scroll (one line each, the column fits; owner decision of 2026-12-07), so
  // the panel is a named region and no tab stop: no focus ring around a whole region.
  it('the patterns panel is a named region, not a tab stop', () => {
    const result = royaleFixture();
    render(<PatternsPanel result={result} view={playbackAt(result, 11)} />);
    const panel = screen.getByRole('region', { name: 'Patterns this round' });
    expect(panel.hasAttribute('tabindex')).toBe(false);
  });

  it('the owner status panel can take focus', () => {
    render(
      <OwnerStatusPanel
        accountId="owner-01"
        points={120}
        rank={2}
        status={null}
        rules={RULES}
        showSeasons={false}
        outInCut={null}
        shieldSaves={[]}
      />,
    );
    const panel = screen.getByTestId('owner-status-owner-01');
    expect(panel.getAttribute('tabindex')).toBe('0');
    expect(panel.hasAttribute('data-sk-scroll-stop')).toBe(true);
  });
});

describe('the standings, a region that scrolls on its own', () => {
  it('are a named list in a panel body a keyboard can reach', () => {
    const result = royaleFixture();
    render(<Standings result={result} view={playbackAt(result, 11)} />);
    // The list keeps its items (a named list); the kit's panel body around it scrolls and is the stop.
    const list = screen.getByRole('list', { name: 'Standings rows' });
    const body = screen.getByTestId('standings').closest('.sk-panel-body');
    expect(body?.contains(list)).toBe(true);
    expect(body?.getAttribute('tabindex')).toBe('0');
    expect(body?.getAttribute('aria-label')).toBe('Standings');
    expect(body?.hasAttribute('data-sk-scroll-stop')).toBe(true);
  });
});

describe('the prizes, a region that scrolls on its own', () => {
  // The list is the scroll box (a half prize at its edge is normal); the panel around
  // it keeps its heading in place (fault of 2026-12-15: the classic result scrolled as a whole).
  it('the prizes of a classic match are a named list a keyboard can reach', () => {
    const result = { ...royaleFixture(), gameType: 'classic' as const, tickedPrizes: ['rows-1'] };
    render(<PrizeList result={result} view={playbackAt(result, 11)} />);
    const list = screen.getByRole('list', { name: 'Prizes' });
    expect(list).toBe(screen.getByTestId('prize-list'));
    // The list keeps its items; the kit's panel body around it is the scroll box and the tab stop.
    const body = list.closest('.sk-panel-body');
    expect(body?.getAttribute('tabindex')).toBe('0');
    expect(body?.getAttribute('aria-label')).toBe('Prizes');
    expect(body?.hasAttribute('data-sk-scroll-stop')).toBe(true);
    expect(body?.classList.contains('sk-scroll-box')).toBe(true);
  });
});
