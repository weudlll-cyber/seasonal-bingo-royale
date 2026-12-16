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
 *                 "Back to the top 4", a note when that player went out, and no letter row on a
 *                 watched card (2026-12-08).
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
import { resultCardHeading } from '../game/ResultCard.js';
import { HostPatterns } from '../host/HostPatterns.js';
import { playbackAt, type PlayerView } from '../playback.js';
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

  // Owner decision of 2026-12-07: an open pattern shows its first-completion bonus beside the
  // points; a taken one shows "first: <name>" and no bonus hint.
  it('shows "+50 % first" on an open pattern only', () => {
    const r = withEvents(8, [scored('bot-02', true)]);
    render(<PatternsPanel result={r} view={playbackAt(r, 10)} />);
    const open = screen.getByTestId('pattern-fourCorners');
    expect(open.querySelector('[aria-hidden="true"]')?.textContent).toBe('+50 % first');
    expect(open.textContent).toContain('still open, +50 % for the first');
    const taken = screen.getByTestId('pattern-rows-1');
    expect(taken.querySelector('[data-testid="pattern-first-bonus"]')).toBeNull();
    expect(taken.textContent).not.toContain('+50 % first');
  });

  it('names everyone the server gave the first bonus on the same draw (D45)', () => {
    const r = withEvents(8, [scored('bot-02', true), scored('owner-01', true)]);
    render(<PatternsPanel result={r} view={playbackAt(r, 10)} />);
    expect(screen.getByTestId('pattern-rows-1').textContent).toContain(
      'first: bot-02, owner-01 (+50 %)',
    );
  });
});

// Owner finding of 2026-12-07: a player out in cut 1 saw the final's draws as drawn on their card.
describe('the card a player out keeps', () => {
  it("keeps the draws of the player's last round, never a later round's", () => {
    const end = playbackAt(result, result.events.length);
    const owner = end.owners[0];
    expect(owner?.eliminated).toBe(true);
    const roundOf = owner?.cardRound ?? -1;
    expect(roundOf).toBeLessThan(end.currentRound);
    // The draws of that round: the drawMade events between its start and the next start.
    const starts = result.events.flatMap((e, i) => (e.type === 'roundStarted' ? [i] : []));
    const own = result.events
      .slice(starts[roundOf], starts[roundOf + 1])
      .flatMap((e) => (e.type === 'drawMade' ? [e.item] : []));
    expect(owner?.cardDraws).toEqual(own);
    expect(owner?.cardDraws).not.toEqual(end.drawsSoFar);
    expect(resultCardHeading(owner as PlayerView, 'own', false)).toBe(
      `Your card · round ${String(roundOf + 1)} · out in cut 1`,
    );
  });
});

// Owner decision of 2026-12-07: the host console lists the stage's patterns, reached first.
describe("the host console's patterns reached", () => {
  it('names the first completer, the draw and how many came after; open ones below', () => {
    const r = withEvents(8, [
      scored('bot-02', true),
      scored('owner-01', false),
      scored('bot-03', false),
    ]);
    const view = playbackAt(r, 11);
    render(<HostPatterns result={r} view={view} />);
    const rows = [...screen.getByTestId('host-patterns').querySelectorAll('li')];
    const reached = screen.getByTestId('host-pattern-rows-1');
    expect(rows[0]).toBe(reached);
    const draw = view.roundPatterns['rows-1']?.firstDraw;
    expect(draw).toBeDefined();
    expect(reached.textContent).toContain(`first: bot-02 · draw ${String((draw?.index ?? 0) + 1)}`);
    expect(reached.textContent).toContain('+2 more');
    expect(screen.getByTestId('host-pattern-fourCorners').className).toContain('is-open');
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
    // The list has the own row out of view: rows of 40 px in a list that shows none, with more
    // content than it holds (a test's DOM lays nothing out).
    const sizes = {
      scrollHeight: 500,
      getBoundingClientRect(this: HTMLElement) {
        return new DOMRect(0, 0, 0, this.classList.contains('rank-row') ? 40 : 0);
      },
    };
    for (const [name, value] of Object.entries(sizes)) {
      const as = typeof value === 'function' ? { value } : { get: () => value };
      Object.defineProperty(HTMLElement.prototype, name, { configurable: true, ...as });
    }
    try {
      render(<Standings result={result} view={playbackAt(result, 13)} />);
      const pinned = screen.getByTestId('own-row-pinned');
      expect(pinned.querySelector('.rank-out')?.textContent).toBe('out');
      expect(pinned.querySelector('.rank-note [title]')?.getAttribute('title')).toBe(
        'out in cut 1 · 10 pts',
      );
      expect(pinned.textContent).toContain('10 pts');
    } finally {
      for (const name of Object.keys(sizes)) Reflect.deleteProperty(HTMLElement.prototype, name);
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

// Only the top rows and the own one are listed, so which names and figures stand there changes
// from draw to draw: the columns' least widths come from all players, or the panel would grow
// after the fit (played match of 2026-12-14).
describe("the standings' least widths", () => {
  it('gives the names one least width, the longest of all players', () => {
    const view = playbackAt(result, 11);
    const floor = () =>
      screen.getByTestId('standings-panel').style.getPropertyValue('--name-floor');
    const named = (name: string) => ({
      ...view,
      standings: view.standings.map((p, i) => (i === 1 ? { ...p, accountId: name } : p)),
    });
    const { rerender } = render(
      <Standings result={result} view={named('Demo_Gwendolyn_Ashbrooke')} />,
    );
    // 0.6 em a letter: a name's letters are narrower than a `ch`, which is a digit's width.
    expect(floor()).toBe('14.4em');
    // Without it the longest left is "owner-01".
    rerender(<Standings result={result} view={named('bo')} />);
    expect(floor()).toBe('4.8em');
  });

  // This font's digits are not all one width: the points take the room of their digit count.
  it('gives the points one least width, by the digits of the highest', () => {
    const view = playbackAt(result, 11);
    const floor = () =>
      screen.getByTestId('standings-panel').style.getPropertyValue('--note-floor');
    const at = (points: number) => ({
      ...view,
      standings: view.standings.map((p, i) => (i === 0 ? { ...p, points } : { ...p, points: 0 })),
    });
    const { rerender } = render(<Standings result={result} view={at(40)} />);
    expect(floor()).toBe('3.30em');
    rerender(<Standings result={result} view={at(100)} />);
    expect(floor()).toBe('3.95em');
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

  // Owner decisions of 2026-12-11 and 2026-12-16: the head is place and name (the standings beside
  // the cards show the points) and a "1", named "1 to go", stands in the card's free centre cell.
  it('shows the best players still in with place, name and a "1 to go" badge, no points', () => {
    render(<WatchCards watch={watch} view={view} followed={null} onBack={vi.fn()} />);
    const best = screen.getByTestId('watch-card-bot-02');
    expect(best.querySelector('.watch-who')?.textContent).toContain('#1');
    expect(best.querySelector('.watch-head > .watch-name')?.textContent).toBe('bot-02');
    expect(best.querySelector('.watch-head')?.getAttribute('title')).toBe('#1 bot-02');
    expect(best.textContent).not.toContain('pts');
    expect(screen.getByRole('img', { name: '1 to go: Full card' })).toBeTruthy();
    const quiet = screen.getByTestId('watch-card-bot-03');
    expect(quiet.querySelectorAll('[data-marked]')[12]?.textContent).toBe('★');
  });

  // Owner decision of 2026-12-07: the cards follow the standings (#1 #2 top, #3 #4 below), no
  // longer a slot each card keeps.
  it('follows the standings order when two places swap', () => {
    const cards = () =>
      [...document.querySelectorAll('[data-testid^="watch-card-"]')].map((c) =>
        c.getAttribute('data-testid'),
      );
    const { rerender } = render(
      <WatchCards watch={watch} view={view} followed={null} onBack={vi.fn()} />,
    );
    expect(cards()).toEqual(['watch-card-bot-02', 'watch-card-bot-03']);
    const swapped = { ...watch, top: ['bot-03', 'bot-02'] };
    rerender(<WatchCards watch={swapped} view={view} followed={null} onBack={vi.fn()} />);
    expect(cards()).toEqual(['watch-card-bot-03', 'watch-card-bot-02']);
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

// Decision of 2026-12-08: a watched card has no B I N G O row; its balls carry the column colours.
describe('a watched card without its letter row (2026-12-08)', () => {
  it('leaves out the letters and keeps the 25 coloured cells', () => {
    const watch = { top: ['bot-02'], cards: {}, oneToGo: {} };
    render(
      <WatchCards watch={watch} view={playbackAt(result, 15)} followed={null} onBack={vi.fn()} />,
    );
    const card = screen.getByTestId('watch-card-bot-02');
    expect(within(card).queryAllByTestId('bingo-letter')).toEqual([]);
    expect(card.querySelectorAll('[data-tone]')).toHaveLength(25);
  });
});
