// @vitest-environment jsdom
/**
 * @file   apps/web/src/host/hostDrawControls.test.tsx
 * @module web/host
 * @brief  The host's draw-mode switch (POLISH-1).
 *
 * Responsibility: the switch marks the active mode and shows the seconds field for timed
 *                 draws only, and Draw next for host draws only.
 * Depends on:     @testing-library/react, ./HostDrawControls, ../playback, ../test/quickTestFixture,
 *                 ../game/useLiveMatch (types)
 * Spec:           docs/spec/01-game-design.md §5, §13
 */
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { LiveState } from '../game/useLiveMatch.js';
import { playbackAt } from '../playback.js';
import { royaleFixture } from '../test/quickTestFixture.js';
import { HostDrawControls } from './HostDrawControls.js';

vi.mock('../game/socket.js', () => ({ intent: () => Promise.resolve({ ok: true }) }));

afterEach(cleanup);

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
