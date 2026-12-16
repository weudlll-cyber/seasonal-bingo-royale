// @vitest-environment jsdom
/**
 * @file   apps/web/src/game/resultSide.test.tsx
 * @module web/game
 * @brief  The wide result puts its rules line and buttons in the right column.
 *
 * Responsibility: on the wide result every viewer sees the final list alone in the left column, and
 *                 the rules line and the buttons in the right one, so the list gets the room: a
 *                 viewer without a card (owner answer of 2026-12-15; the host's console is the same
 *                 rule, ./wideScreens.test.tsx) and a player with one (owner order of 2026-12-16:
 *                 under the list the chat strip cut the buttons at 1024x600).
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
  it('has the rules line and the buttons in the right column too, the list alone on the left', async () => {
    await showResult(true);
    expect(column('final-rule')?.classList.contains('wide-right')).toBe(true);
    expect(column('end-actions')).toBe(column('final-rule'));
    expect(column('result')?.classList.contains('wide-left')).toBe(true);
  });
});
