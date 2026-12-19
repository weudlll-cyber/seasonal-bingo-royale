// @vitest-environment jsdom
/**
 * @file   apps/web/src/components/results.test.tsx
 * @module web
 * @brief  Ranked rows, divider, podium, empty match log and the host's draw switch (POLISH-1).
 *
 * Responsibility: standings show players still in above a divider and the out rows
 *                 below it, dimmed with "out", each with four season icons; the final
 *                 placement states the owner's place and puts places 1–3 on a podium; the
 *                 match log is hidden while empty; the host's draw-mode switch marks the
 *                 active mode and shows the seconds field for timed draws only.
 * Depends on:     @testing-library/react, ./Standings, ./FinalPlacement, ./RecentEvents,
 *                 ../host/HostDrawControls, ../playback, ../test/quickTestFixture, ./DrawTicker,
 *                 ../game/useLiveMatch
 * Spec:           docs/spec/01-game-design.md §5, §7.5, §13
 */
import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { DrawTicker } from './DrawTicker.js';
import { FinalPlacement } from './FinalPlacement.js';
import { RecentEvents } from './RecentEvents.js';
import { Standings } from './Standings.js';
import type { LiveState } from '../game/useLiveMatch.js';
import { HostDrawControls } from '../host/HostDrawControls.js';
import { playbackAt } from '../playback.js';
import { royaleFixture } from '../test/quickTestFixture.js';

vi.mock('../game/socket.js', () => ({ intent: () => Promise.resolve({ ok: true }) }));

afterEach(cleanup);

describe('ranked rows', () => {
  it('lists players still in, a divider, then the out rows dimmed with "out"', () => {
    const result = royaleFixture();
    // After the cut: owner-01 is out, both bots go on.
    render(<Standings result={result} view={playbackAt(result, 11)} />);
    const items = [...screen.getByTestId('standings').children];
    expect(items.map((li) => li.getAttribute('data-testid') ?? li.textContent)).toEqual([
      'Still in',
      'standing-bot-02',
      'standing-bot-03',
      'Out of the match',
      'standing-owner-01',
      'own-row-pinned',
    ]);
    const out = screen.getByTestId('standing-owner-01');
    expect(out.className).toContain('is-out');
    expect(within(out).getByText('out')).toBeTruthy();
    expect(within(out).getAllByRole('img')).toHaveLength(4);
  });

  it('pins a copy of the own place under the wide final list', () => {
    const result = royaleFixture();
    const view = playbackAt(result, result.events.length);
    render(<FinalPlacement result={result} view={view} wide />);
    const pin = screen.getByTestId('final-own-pin').closest('[data-sk-own-pin="bottom"]');
    expect(pin?.parentElement?.className).toContain('final-list');
    expect(document.querySelectorAll('.final-list [data-sk-own]').length).toBeGreaterThan(0);
  });

  it('lists every place as a row, a medal before places 1–3, no repeated own-place line', () => {
    const result = royaleFixture();
    const view = playbackAt(result, result.events.length);
    render(<FinalPlacement result={result} view={view} />);
    // The kit's dense frame: one card, more places in a low window (K93).
    expect(screen.getByTestId('result').getAttribute('data-sk-density')).toBe('dense');
    expect(screen.queryByTestId('final-own')).toBeNull();
    const rows = screen.getAllByTestId(/^final-row-/);
    expect(rows.map((r) => r.getAttribute('data-place'))).toEqual(['1', '2', '3']);
    expect(rows.map((r) => r.querySelector('.rank-medal')?.getAttribute('data-medal'))).toEqual([
      'gold',
      'silver',
      'bronze',
    ]);
    expect(rows[2]?.className).toContain('is-own');
  });

  it('names a season draw in the ticker next to its icon', () => {
    render(<DrawTicker draws={[5, 104]} speedWindowMs={3000} />);
    expect(screen.getByTestId('draw-ticker').textContent).toBe('B 5Winter');
    expect(screen.getByRole('img', { name: 'Winter' })).toBeTruthy();
  });

  it('hides the match log while it is empty', () => {
    const { container } = render(<RecentEvents banners={[]} />);
    expect(container.innerHTML).toBe('');
  });
});

describe("the host's draw-mode switch", () => {
  const live = (drawMode: 'auto' | 'host') =>
    ({
      match: {
        code: 'SW1',
        settings: {
          markingMode: 'manual',
          missedNumbers: { kind: 'noAutoMark' },
          drawMode,
          drawIntervalMs: 5000,
        },
      },
      view: { events: [], drawIntervalRangeMs: { min: 4000, max: 60_000 } },
    }) as unknown as LiveState;

  it('marks the active mode; seconds for timed draws, Draw next for host draws only', () => {
    const view = playbackAt(royaleFixture(), 0);
    const { rerender } = render(<HostDrawControls live={live('host')} view={view} />);
    expect(screen.getByTestId('host-mode-host').getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByTestId('host-mode-host').textContent).toBe('✓ Host draws');
    expect(screen.getByTestId('host-mode-timed').getAttribute('aria-pressed')).toBe('false');
    expect(screen.queryByTestId('host-seconds')).toBeNull();
    expect(screen.getByTestId('host-draw-next')).toBeTruthy();
    rerender(<HostDrawControls live={live('auto')} view={view} />);
    expect(screen.getByTestId('host-mode-timed').textContent).toBe('✓ Timed draws');
    expect(screen.getByTestId('host-seconds')).toBeTruthy();
    // Timed draws need nothing pressed: no Draw next at all.
    expect(screen.queryByTestId('host-draw-next')).toBeNull();
  });
});
