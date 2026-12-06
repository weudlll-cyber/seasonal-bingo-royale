// @vitest-environment jsdom
/**
 * @file   apps/web/src/components/clarity.test.tsx
 * @module web
 * @brief  Patterns this round, newest event lines, the final's fresh start, grouped standings,
 *         the watched cards (PLAYER-CLARITY, D23, D24).
 *
 * Responsibility: pins the clarity rules: the royale patterns panel (points, viewer's tick, who
 *                 was first +50 % or "still open"); newest 3 event lines apart from the expandable
 *                 full log, grouped by round with a separator and earlier rounds dimmed; the
 *                 final's closable notice (all start at 0, how it is won); standings groups with
 *                 the cut and points at that moment; only players still in can be followed;
 *                 watched cards (name, place, points, "1 to go"), the followed player alone with
 *                 "Back to the top 4", and a note when that player went out.
 * Depends on:     @testing-library/react, ./PatternsPanel, ./RecentEvents, ./FinalNotice,
 *                 ./Standings, ../game/WatchCards, ../playback, ../test/quickTestFixture
 * Spec:           docs/spec/01-game-design.md §7.5, §8.1, §13 (D23, D24)
 */
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { FinalNotice } from './FinalNotice.js';
import { PatternsPanel } from './PatternsPanel.js';
import { RecentEvents } from './RecentEvents.js';
import { Standings } from './Standings.js';
import { WatchCards } from '../game/WatchCards.js';
import { playbackAt } from '../playback.js';
import { numberCard, royaleFixture } from '../test/quickTestFixture.js';
import type { QuickTestResult } from '../types.js';

afterEach(cleanup);

const result = royaleFixture();
const scored = (accountId: string, firstInRound: boolean) => ({
  type: 'patternScored' as const,
  accountId,
  cardIndex: 0,
  prizeKey: 'rows-1',
  points: 150,
  firstInRound,
});
const withEvents = (at: number, extra: QuickTestResult['events']): QuickTestResult => ({
  ...result,
  events: [...result.events.slice(0, at), ...extra, ...result.events.slice(at)],
});

describe('patterns this round', () => {
  it('lists the patterns with points, the viewer tick, who was first or still open', () => {
    const r = withEvents(8, [scored('bot-02', true), scored('owner-01', false)]);
    render(<PatternsPanel result={r} view={playbackAt(r, 10)} />);
    const row = screen.getByTestId('pattern-rows-1');
    expect(row.textContent).toContain('1 row');
    expect(row.textContent).toContain('100 pts');
    expect(row.textContent).toContain('✓');
    expect(row.textContent).toContain('first: bot-02 (+50 %)');
    expect(screen.getByTestId('pattern-fourCorners').textContent).toContain('still open');
  });

  it('names everyone the server gave the first bonus on the same draw (D45)', () => {
    const r = withEvents(8, [scored('bot-02', true), scored('owner-01', true)]);
    render(<PatternsPanel result={r} view={playbackAt(r, 10)} />);
    expect(screen.getByTestId('pattern-rows-1').textContent).toContain(
      'first: bot-02, owner-01 (+50 %)',
    );
  });
});

describe('newest event lines', () => {
  it('shows the newest 3 lines and keeps the whole log one click away', () => {
    const banners = ['a', 'b', 'c', 'd', 'e'].map((t) => ({ key: t, text: `line ${t}`, round: 0 }));
    render(<RecentEvents banners={banners} />);
    const recent = [...screen.getByTestId('recent-events').querySelectorAll('li')];
    expect(recent.map((li) => li.textContent)).toEqual(['line e', 'line d', 'line c']);
    expect(screen.getByTestId('match-log').querySelectorAll('li')).toHaveLength(5);
    expect(screen.getByText('Whole match log (5)')).toBeTruthy();
    // One round only: no separator.
    expect(screen.queryAllByTestId('round-separator')).toHaveLength(0);
  });

  it('puts a new round under its own separator, the earlier round dimmed below', () => {
    const line = (key: string, round: number) => ({ key, text: key, round });
    const banners = [line('Round 1 over', 0), line('Cut 1', 0), line('bot-02 completed 1 row', 1)];
    render(<RecentEvents banners={banners} />);
    const recent = screen.getByTestId('recent-events');
    const items = [...recent.querySelectorAll('li')];
    expect(items.map((li) => li.textContent)).toEqual([
      'bot-02 completed 1 row',
      'Cut 1',
      'Round 1 over',
    ]);
    expect(items.map((li) => li.classList.contains('is-earlier'))).toEqual([false, true, true]);
    const [top] = within(recent).getAllByTestId('round-separator');
    expect(top?.textContent).toBe('Round 2');
    // The separator sits above the new round's lines.
    expect(recent.firstElementChild).toBe(top);
    // The whole log: newest first, every round under its own separator.
    const log = screen.getByTestId('match-log');
    expect(
      within(log)
        .getAllByTestId('round-separator')
        .map((s) => s.textContent),
    ).toEqual(['Round 2', 'Round 1']);
    expect([...log.querySelectorAll('li')].map((li) => li.textContent)).toEqual([
      'bot-02 completed 1 row',
      'Cut 1',
      'Round 1 over',
    ]);
  });
});

describe("the final's fresh start (D23)", () => {
  it('says every finalist starts at 0 and how the final is won, until closed', () => {
    render(<FinalNotice result={result} view={playbackAt(result, 12)} />);
    expect(screen.getByTestId('final-notice').textContent).toContain(
      'Final: all 2 finalists start at 0 points — the first full card wins.',
    );
    fireEvent.click(screen.getByText('Got it'));
    expect(screen.queryByTestId('final-notice')).toBeNull();
  });

  it('is not shown before the final', () => {
    render(<FinalNotice result={result} view={playbackAt(result, 6)} />);
    expect(screen.queryByTestId('final-notice')).toBeNull();
  });
});

describe('grouped standings (D23)', () => {
  const labels = () =>
    [...screen.getByTestId('standings').children].map(
      (li) => li.getAttribute('data-testid') ?? li.textContent,
    );

  it('labels the players still playing before the final', () => {
    render(<Standings result={result} view={playbackAt(result, 11)} />);
    expect(labels()).toEqual([
      'Still in',
      'standing-bot-02',
      'standing-bot-03',
      'Out of the match',
      'standing-owner-01',
    ]);
  });

  it('separates the finalists from the players out, with their cut and points then', () => {
    render(<Standings result={result} view={playbackAt(result, 13)} />);
    expect(labels()).toEqual([
      'In the final',
      'standing-bot-02',
      'standing-bot-03',
      'Out of the match',
      'standing-owner-01',
    ]);
    expect(screen.getByTestId('standing-owner-01').textContent).toContain('out in cut 1 · 10 pts');
  });
});

describe('the standings rows (D24)', () => {
  it('keeps the own row in the strip below the list on one line: the out badge, the long text as its name', () => {
    // The list has the own row out of view: the observer reports no part of it.
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        constructor(private readonly callback: (e: { intersectionRatio: number }[]) => void) {}
        observe(): void {
          this.callback([{ intersectionRatio: 0 }]);
        }
        disconnect(): void {}
      },
    );
    try {
      render(<Standings result={result} view={playbackAt(result, 13)} />);
      const pinned = screen.getByTestId('own-row-pinned');
      expect(pinned.querySelector('.rank-out')?.textContent).toBe('out');
      expect(pinned.querySelector('.rank-note [title]')?.getAttribute('title')).toBe(
        'out in cut 1 · 10 pts',
      );
      expect(pinned.textContent).toContain('10 pts');
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('lets a watcher follow only players still in', () => {
    const follow = vi.fn();
    render(<Standings result={result} view={playbackAt(result, 13)} onFollow={follow} />);
    fireEvent.click(screen.getByRole('button', { name: /bot-03/ }));
    expect(follow).toHaveBeenCalledWith('bot-03');
    expect(screen.queryByRole('button', { name: /owner-01/ })).toBeNull();
  });
});

describe('the watched cards (D24)', () => {
  const watch = {
    top: ['bot-02', 'bot-03'],
    cards: {},
    oneToGo: { 'bot-02': ['fullCard'], 'bot-03': [] },
  };
  // In the final round both bots hold a card (round 2 deals them).
  const view = playbackAt(result, 15);

  it('shows the best players still in with place, points and "1 to go"', () => {
    render(<WatchCards watch={watch} view={view} followed={null} onBack={vi.fn()} />);
    const best = screen.getByTestId('watch-card-bot-02');
    expect(best.textContent).toContain('#1 bot-02');
    expect(best.textContent).toContain('1 to go: Full card');
    expect(screen.getByTestId('watch-card-bot-03')).toBeTruthy();
  });

  it('shows a followed player alone, with the way back', () => {
    const back = vi.fn();
    render(<WatchCards watch={watch} view={view} followed="bot-03" onBack={back} />);
    expect(screen.queryByTestId('watch-card-bot-02')).toBeNull();
    fireEvent.click(screen.getByText('Back to the top 4'));
    expect(back).toHaveBeenCalled();
  });

  it('says when the followed player went out and shows the top again', () => {
    const outView = playbackAt(result, 11);
    const cards = {
      ...outView,
      standings: outView.standings.map((p) => ({ ...p, cards: [numberCard(0)] })),
    };
    render(<WatchCards watch={watch} view={cards} followed="owner-01" onBack={vi.fn()} />);
    expect(screen.getByTestId('watch-followed-out').textContent).toBe(
      'owner-01 is out — back to the top 4',
    );
    expect(screen.getByTestId('watch-card-bot-02')).toBeTruthy();
  });
});
