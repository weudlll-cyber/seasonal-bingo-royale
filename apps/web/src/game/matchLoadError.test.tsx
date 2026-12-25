// @vitest-environment jsdom
/**
 * @file   apps/web/src/game/matchLoadError.test.tsx
 * @module web/game
 * @brief  A match that cannot be loaded says so in a plain sentence, never "404 NOT_FOUND".
 *
 * Responsibility: the player's screen and the host console show the sentence for the server's
 *                 code (./labels problemText) when the match state answers 404 NOT_FOUND.
 * Depends on:     @testing-library/react, ../host/HostConsole, ./MatchScreen, ../test/matchFixture
 * Spec:           docs/spec/05-api-design.md §2.3
 */
import { cleanup, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { HostConsole } from '../host/HostConsole.js';
import { show } from '../test/matchFixture.js';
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

const SENTENCE = 'We could not find that match. Check the code, or go back to the lobby.';

function notFound(): void {
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string) =>
      Promise.resolve(
        url.endsWith('/session')
          ? new Response(JSON.stringify({ accountId: null }))
          : new Response(JSON.stringify({ code: 'NOT_FOUND' }), { status: 404 }),
      ),
    ),
  );
}

describe('a match that cannot be loaded', () => {
  it('shows the plain sentence on the player screen', async () => {
    notFound();
    await show(<MatchScreen code="NOPE00" />);
    expect(document.body.textContent).toContain(SENTENCE);
    expect(document.body.textContent).not.toContain('NOT_FOUND');
  });

  it('shows it on the host console too', async () => {
    notFound();
    await show(<HostConsole code="NOPE00" />);
    expect(screen.getByText(SENTENCE)).toBeTruthy();
  });
});
