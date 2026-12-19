// @vitest-environment jsdom
/**
 * @file   apps/web/src/game/lastNumbersTiming.test.tsx
 * @module web/game
 * @brief  A number is in "Last numbers" the moment it leaves the big spot (owner decision of
 *         2026-12-12): while the next ball is on its way the newest landed draw is in the row.
 *
 * Depends on:     @testing-library/react, ./MatchScreen (BallAndNumbers), ./WideBall
 * Spec:           docs/spec/01-game-design.md §6, §13
 */
import { royaleRealtimeDefault } from '@sbr/contracts';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import type { PlaybackView } from '../playback.js';
import { BallAndNumbers } from './MatchScreen.js';
import type { BallFeed } from './useLanding.js';
import type { LiveState } from './useLiveMatch.js';
import { WideBall } from './WideBall.js';

afterEach(cleanup);

const result = { speedWindowMs: 3000, markingMode: 'manual' } as LiveState['view'];
const match = {
  settings: { drawMode: 'host', drawIntervalMs: royaleRealtimeDefault.draws.intervalMsRealtime },
  mode: 'realtime',
} as Parameters<typeof WideBall>[0]['match'] & object;

// Two draws have landed (1, then 16); `flying`: a third (31) is on its way to the big spot.
function screenAt(flying: boolean): { view: PlaybackView; ball: BallFeed } {
  const view = {
    drawsSoFar: [1, 16],
    roundOver: false,
    finished: false,
    banners: [],
  } as unknown as PlaybackView;
  const arrival = {
    fresh: flying,
    animate: flying,
    ms: 2200,
    at: 0,
    landed: !flying,
    lateMs: 0,
    known: false,
  };
  return { view, ball: { draws: flying ? [1, 16, 31] : [1, 16], arrival } };
}

const inRow = (): (string | null)[] =>
  [...document.querySelectorAll('.last-ball')].map((el) => el.getAttribute('data-item'));

describe.each([
  [
    'a wide screen',
    (flying: boolean) => {
      const { view, ball } = screenAt(flying);
      return <WideBall result={result} view={view} ball={ball} tapping match={match} />;
    },
  ],
  [
    'a narrow screen',
    (flying: boolean) => {
      const { view, ball } = screenAt(flying);
      return <BallAndNumbers result={result} view={view} ball={ball} match={match} />;
    },
  ],
])('"Last numbers" on %s', (_, show) => {
  it('holds the number before while the big spot shows it', () => {
    render(show(false));
    expect(inRow()).toEqual(['1']);
  });

  it('has the number as soon as the next ball takes the big spot, and never the one on its way', () => {
    render(show(true));
    expect(inRow()).toEqual(['16', '1']);
    expect(screen.getByTestId('draw-newest').getAttribute('data-item')).toBe('16');
    expect(screen.getByTestId('draw-ticker').textContent).not.toContain('31');
  });
});
