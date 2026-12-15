// @vitest-environment jsdom
/**
 * @file   apps/web/src/components/scrollRegions.test.tsx
 * @module web
 * @brief  The regions that scroll on their own can take keyboard focus and have a name.
 *
 * Responsibility: the website sweep's axe rule `scrollable-region-focusable` (WCAG 2.1.1) found
 *                 the drawn numbers (results screens, interludes) and the standings list
 *                 (interlude, console round) scrolling inside the arena without a way for a
 *                 keyboard to reach them (docs/concepts/fit-audit.md §7). The drawn numbers
 *                 are a named region and a tab stop; the standings stay a list (a region role
 *                 would take its items out of it) with a name and a tab stop; under the docked
 *                 chat the status panel scrolls too (the same). The patterns panel never scrolls
 *                 and is no tab stop (owner decision of 2026-12-07).
 * Depends on:     @testing-library/react, ./DrawTicker, ./Standings, ./PatternsPanel, ./PlayerPills, ./Playback (PrizeList),
 *                 ./OwnerStatusPanel, ../playback, ../test/quickTestFixture
 * Spec:           docs/concepts/fit-audit.md §7; WCAG 2.1.1
 */
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { DrawTicker } from './DrawTicker.js';
import { OwnerStatusPanel } from './OwnerStatusPanel.js';
import { PatternsPanel } from './PatternsPanel.js';
import { PrizeList } from './Playback.js';
import { PlayerPills } from './PlayerPills.js';
import { Standings } from './Standings.js';
import { playbackAt } from '../playback.js';
import { royaleFixture, SEASON_EFFECTS } from '../test/quickTestFixture.js';

vi.mock('../game/socket.js', () => ({ intent: () => Promise.resolve({ ok: true }) }));

afterEach(cleanup);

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
  });

  it('the standings list is a named list a keyboard can reach', () => {
    const result = royaleFixture();
    render(<Standings result={result} view={playbackAt(result, 11)} />);
    const list = screen.getByRole('list', { name: 'Standings rows' });
    expect(list).toBe(screen.getByTestId('standings'));
    expect(list.getAttribute('tabindex')).toBe('0');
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
    expect(screen.getByTestId('owner-status-owner-01').getAttribute('tabindex')).toBe('0');
  });
});

describe('the prizes, a region that scrolls on its own', () => {
  // The list is the scroll box, so the "More below" sign ends at a whole prize; the panel around
  // it keeps its heading in place (fault of 2026-12-15: the classic result scrolled as a whole).
  it('the prizes of a classic match are a named list a keyboard can reach', () => {
    const result = { ...royaleFixture(), gameType: 'classic' as const, tickedPrizes: ['rows-1'] };
    render(<PrizeList result={result} view={playbackAt(result, 11)} />);
    const list = screen.getByRole('list', { name: 'Prizes' });
    expect(list).toBe(screen.getByTestId('prize-list'));
    expect(list.getAttribute('tabindex')).toBe('0');
    expect(list.classList.contains('sk-scroll-box')).toBe(true);
  });
});
