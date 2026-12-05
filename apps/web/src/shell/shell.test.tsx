// @vitest-environment jsdom
/**
 * @file   apps/web/src/shell/shell.test.tsx
 * @module web/shell
 * @brief  The app shell: routes, the dev-only quick sign-in, the host link by permission.
 *
 * Responsibility: hashes map to the lobby, match, host and "Test a match" screens and back;
 *                 the quick sign-in buttons "Sign in as host" / "Sign in as player 1/2/3"
 *                 exist only in development (production passes dev=false); "Host a match"
 *                 shows only with `match.create`; the "Test a match" link only in development; in
 *                 website mode "← Seasonal Entertainment" leads to /games in the same tab, and a
 *                 standalone install (local mode, or no mode said) has no such link.
 * Depends on:     @testing-library/react, ./AppShell, ./router, ./session
 * Spec:           docs/spec/05-api-design.md §2.1; docs/spec/01-game-design.md §13
 */
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { AppShell } from './AppShell.js';
import { hrefOf, parseRoute } from './router.js';
import { SessionProvider } from './session.js';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  window.location.hash = '';
  window.localStorage.removeItem('se.theme');
  document.documentElement.removeAttribute('data-theme');
});

// `mode`: the server's sign-in mode (the chat dock test's switch); none says nothing about it.
function serve(permissions: readonly string[], mode?: 'local' | 'website'): void {
  const session = {
    signedIn: permissions.length > 0,
    account: permissions.length > 0 ? { id: 'a', displayName: 'dev-host' } : null,
    permissions,
    csrfToken: 'x',
    ...(mode === undefined ? {} : { authMode: mode }),
    ...(mode === 'website' ? { signInPath: '/games/bingo/auth/website' } : {}),
  };
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string) =>
      Promise.resolve(
        new Response(JSON.stringify(url.endsWith('/session') ? session : { matches: [] })),
      ),
    ),
  );
  // jsdom has no matchMedia; the bar's theme toggle asks it for the system setting.
  vi.stubGlobal('matchMedia', () => ({
    matches: false,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
}

async function renderShell(dev: boolean): Promise<void> {
  render(
    <SessionProvider>
      <AppShell dev={dev} />
    </SessionProvider>,
  );
  await act(async () => {
    await Promise.resolve();
  });
}

describe('routes', () => {
  it('maps hashes to screens and back', () => {
    expect(parseRoute('#/')).toEqual({ name: 'lobby' });
    expect(parseRoute('#/match/ABC123')).toEqual({ name: 'match', code: 'ABC123' });
    expect(parseRoute('#/host/new')).toEqual({ name: 'hostNew' });
    expect(parseRoute('#/host/ABC123')).toEqual({ name: 'host', code: 'ABC123' });
    expect(parseRoute('#/quicktest')).toEqual({ name: 'quicktest' });
    expect(hrefOf({ name: 'match', code: 'X' })).toBe('#/match/X');
  });
});

describe('app shell', () => {
  it('offers the quick sign-in only in development', async () => {
    serve([]);
    await renderShell(true);
    // One compact menu in the bar; its items appear when it opens.
    expect(screen.queryByTestId('dev-sign-in-host')).toBeNull();
    // The development tools load on demand (lazy import, left out of production bundles).
    fireEvent.click(await screen.findByTestId('dev-menu'));
    expect(screen.getByTestId('dev-sign-in-host').textContent).toBe('Sign in as host');
    expect(screen.getByText(/One window holds one sign-in/)).toBeTruthy();
    expect(screen.getByTestId('dev-sign-in-player-3').textContent).toBe('Sign in as player 3');
    expect(await screen.findByText('Test a match')).toBeTruthy();
    cleanup();
    await renderShell(false);
    expect(screen.queryByTestId('dev-menu')).toBeNull();
    expect(screen.queryByText('Test a match')).toBeNull();
    // Its address opens the lobby in a production build (its server route is dev-only).
    cleanup();
    window.location.hash = '#/quicktest';
    await renderShell(false);
    expect(screen.queryByTestId('start-run')).toBeNull();
    window.location.hash = '';
  });

  it('names the highest role: owner, admin, organizer or player', async () => {
    const chip = async (permissions: string[]) => {
      serve(permissions);
      await renderShell(false);
      const text = (await screen.findByTestId('signed-in-as')).textContent;
      cleanup();
      return text;
    };
    expect(await chip(['match.create', 'admin.view', 'technical.edit'])).toBe(
      'Signed in as dev-host (owner)',
    );
    expect(await chip(['match.create', 'admin.view'])).toBe('Signed in as dev-host (admin)');
    expect(await chip(['match.create'])).toBe('Signed in as dev-host (organizer)');
    expect(await chip(['match.join'])).toBe('Signed in as dev-host (player)');
  });

  it('shows "Host a match" and the organizer role only with match.create', async () => {
    serve(['match.watch', 'match.join', 'match.create', 'match.manage']);
    await renderShell(false);
    expect(await screen.findByText('Host a match')).toBeTruthy();
    expect(screen.getByTestId('signed-in-as').textContent).toBe(
      'Signed in as dev-host (organizer)',
    );
    cleanup();
    serve(['match.watch', 'match.join']);
    await renderShell(false);
    expect(screen.queryByText('Host a match')).toBeNull();
    expect(screen.getByTestId('signed-in-as').textContent).toBe('Signed in as dev-host (player)');
  });
});

describe("the bar's theme toggle (the kit's ThemeToggle)", () => {
  it("names the shown theme in the kit's data-sk- attribute (v0.10.1 renames)", async () => {
    serve([]);
    document.documentElement.setAttribute('data-theme', 'dark');
    window.localStorage.setItem('se.theme', 'dark');
    await renderShell(false);
    const toggle = await screen.findByTestId('theme-toggle');
    expect(toggle.getAttribute('data-sk-theme-now')).toBe('dark');
    expect(toggle.hasAttribute('data-theme-now')).toBe(false);
  });
});

describe('the way back to the website (its GAME-INTEGRATION.md section 8)', () => {
  it('links "← Seasonal Entertainment" to /games in the same tab in website mode', async () => {
    serve([], 'website');
    await renderShell(false);
    // The kit's BackLink: the arrow is drawn, not read, so the link is named by its words.
    const back = await screen.findByRole('link', { name: 'Seasonal Entertainment' });
    expect(back.textContent).toBe('← Seasonal Entertainment');
    expect(back.getAttribute('href')).toBe('/games');
    expect(back.getAttribute('target')).toBeNull();
  });

  it('is not there in a standalone install', async () => {
    for (const mode of ['local', undefined] as const) {
      serve([], mode);
      await renderShell(false);
      // Once the session (and with it the mode) is known.
      await waitFor(() => {
        expect(document.querySelector('[data-session="known"]')).not.toBeNull();
      });
      expect(screen.queryByTestId('back-link')).toBeNull();
      cleanup();
    }
  });
});

describe('the session after a quick sign-in', () => {
  it('keeps the sign-in when the first session answer arrives after it', async () => {
    const anonymous = { signedIn: false, account: null, permissions: [], csrfToken: 'x' };
    const host = {
      signedIn: true,
      account: { id: 'a', displayName: 'dev-host' },
      permissions: ['match.create'],
      csrfToken: 'y',
    };
    // The first GET /session (sent on load, before the sign-in) answers last.
    let answerFirst: (r: Response) => void = () => undefined;
    let sessionCalls = 0;
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string) => {
        // The lobby's lists (the matches, the player's own, D39) are empty.
        if (!url.endsWith('/session')) return Promise.resolve(new Response('{"matches":[]}'));
        sessionCalls += 1;
        if (sessionCalls === 1) return new Promise<Response>((r) => (answerFirst = r));
        return Promise.resolve(new Response(JSON.stringify(host)));
      }),
    );
    vi.stubGlobal('matchMedia', () => ({
      matches: false,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    }));
    await renderShell(true);
    fireEvent.click(await screen.findByTestId('dev-menu'));
    fireEvent.click(screen.getByTestId('dev-sign-in-host'));
    expect(await screen.findByTestId('signed-in-as')).toBeTruthy();
    await act(async () => {
      answerFirst(new Response(JSON.stringify(anonymous)));
      await Promise.resolve();
    });
    expect(screen.getByTestId('signed-in-as').textContent).toBe(
      'Signed in as dev-host (organizer)',
    );
  });
});
