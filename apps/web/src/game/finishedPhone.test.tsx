// @vitest-environment jsdom
/**
 * @file   apps/web/src/game/finishedPhone.test.tsx
 * @module web/game
 * @brief  A phone's result puts the player's own place and card above the final list (2026-12-15).
 *
 * Responsibility: on the stacked screen at the end of a match a player who took part sees their
 *                 own place and card before "Final placement", so they are in view without
 *                 scrolling past the whole list (owner answer of 2026-12-15); the list and the end
 *                 actions follow, then the ball and the round's numbers. During the match the
 *                 order stays: the list's place is the notice's, above the arena.
 * Depends on:     @testing-library/react, ./MatchScreen, ../test/matchFixture,
 *                 ../test/quickTestFixture, ../shell/session
 * Spec:           docs/spec/01-game-design.md §13
 */
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { SessionProvider } from '../shell/session.js';
import { matchSummary } from '../test/matchFixture.js';
import { royaleFixture } from '../test/quickTestFixture.js';
import { MatchScreen } from './MatchScreen.js';

vi.mock('./socket.js', () => ({
  gameSocket: () => ({ on: () => undefined, off: () => undefined, connected: false }),
  intent: () => Promise.resolve({ ok: true }),
  resetSocket: () => undefined,
}));

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

// The stacked screen: a phone window, the kit's phone view (useDockView).
beforeEach(() => {
  vi.stubGlobal('innerWidth', 390);
  vi.stubGlobal('innerHeight', 844);
});

const session = {
  signedIn: true,
  account: { id: 'h', displayName: 'owner-01' },
  permissions: ['match.join'],
  csrfToken: 'x',
};

// The fixture's player is out in cut 1; `through` lets them survive every cut, so they are in
// play at the end with their own cards.
async function showMatch(through: boolean): Promise<void> {
  const base = royaleFixture();
  const view = through
    ? {
        ...base,
        events: base.events.map((e) =>
          e.type === 'cutApplied'
            ? { ...e, survivors: [...e.survivors, ...e.eliminated], eliminated: [] }
            : e,
        ),
      }
    : base;
  const body = (url: string) =>
    url.endsWith('/session')
      ? session
      : {
          match: matchSummary({ code: 'END001', status: 'finished' }),
          seq: 0,
          since: 0,
          me: 'owner-01',
          view,
        };
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string) => Promise.resolve(new Response(JSON.stringify(body(url))))),
  );
  render(
    <SessionProvider>
      <MatchScreen code="END001" />
    </SessionProvider>,
  );
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

// Whether `a` comes before `b` in the page.
const before = (a: Element | null, b: Element | null): boolean =>
  a !== null &&
  b !== null &&
  (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;

describe('the result on a phone', () => {
  it('shows the own place and the own card above the final list', async () => {
    await showMatch(true);
    const place = document.querySelector('[data-testid^="owner-status-"]');
    const cards = document.querySelector('.arena-cards');
    const list = screen.getByTestId('result');
    expect(cards?.getAttribute('aria-label')).toBe('Your cards');
    expect(before(place, cards)).toBe(true);
    expect(before(cards, list)).toBe(true);
    // The end actions stay with the list.
    expect(before(list, screen.getByTestId('end-actions'))).toBe(true);
  });

  it('shows an eliminated player their place first; the watched cards stay below the list', async () => {
    await showMatch(false);
    const place = document.querySelector('[data-testid^="owner-status-"]');
    const cards = document.querySelector('.arena-cards');
    const list = screen.getByTestId('result');
    expect(cards?.getAttribute('aria-label')).toBe('Watched cards');
    expect(before(place, list)).toBe(true);
    expect(before(list, cards)).toBe(true);
  });

  it('never starts a wrapped placement note with the dot between cut and points', async () => {
    await showMatch(false);
    expect(screen.getByTestId('result').textContent).toContain('out in cut 1\u00a0·');
  });
});
