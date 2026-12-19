// @vitest-environment jsdom
/**
 * @file   apps/web/src/game/resultSide.test.tsx
 * @module web/game
 * @brief  The wide result's buttons stand in the right column; the rules line depends on the own card.
 *
 * Responsibility: on the wide result a viewer without an own card (a spectator; the host's console
 *                 is the same rule, ./wideScreens.test.tsx) sees the final list alone in
 *                 the left column, and the rules line and the buttons in the right one, so the list
 *                 gets the room (owner answer of 2026-12-15). A player with an own card keeps the
 *                 rules line under the list; the buttons stand on the right for every viewer
 *                 (owner decision of 2026-12-16).
 * Depends on:     @testing-library/react, ./MatchScreen, ../test/matchFixture,
 *                 ../test/quickTestFixture, ../shell/session
 * Spec:           docs/spec/01-game-design.md §13
 */
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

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

const session = {
  signedIn: true,
  account: { id: 'h', displayName: 'viewer' },
  permissions: ['match.join'],
  csrfToken: 'x',
};

// A finished match on a desktop window; `plays`: the viewer is one of its players.
async function showResult(plays: boolean): Promise<void> {
  const base = royaleFixture();
  const view = {
    ...base,
    players: base.players.map((p) => ({ ...p, isOwner: plays && p.isOwner })),
  };
  const body = (url: string) =>
    url.endsWith('/session')
      ? session
      : {
          match: matchSummary({ code: 'END001', status: 'finished' }),
          seq: 0,
          since: 0,
          me: 'x',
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

const column = (testId: string): HTMLElement | null =>
  screen.getByTestId(testId).closest('.wide-col');

describe('the wide result without an own card', () => {
  it('keeps only the list in the left column; the rules and the buttons stand on the right', async () => {
    await showResult(false);
    const left = column('result');
    const rule = column('final-rule');
    expect(left?.classList.contains('wide-left')).toBe(true);
    expect(rule?.classList.contains('wide-right')).toBe(true);
    expect(column('end-actions')).toBe(rule);
  });
});

describe('the wide result of a player', () => {
  it('keeps the rules line under the list and puts the buttons on the right', async () => {
    await showResult(true);
    expect(column('final-rule')).toBe(column('result'));
    expect(column('end-actions')?.classList.contains('wide-right')).toBe(true);
  });

  // The floor of 7 places is the slot's (./wideFloors.css): a least height on the box itself held it
  // over the kit's cut to whole rows, and a half row showed (kit v0.64.4).
  it('stands the scrolling list in a slot of its own', async () => {
    await showResult(true);
    const list = screen.getByTestId('result').closest('.final-list');
    expect(list?.parentElement?.className).toBe('final-slot');
  });
});
