// @vitest-environment jsdom
/**
 * @file   apps/web/src/account/websiteSignIn.test.tsx
 * @module web/account
 * @brief  Website mode on the client: one "Sign in" to the website, no forms (D37).
 *
 * Responsibility: when the server says `authMode: 'website'`, the top bar shows one "Sign in"
 *                 that opens the server's website sign-in route with this page as `next`, no
 *                 "Register" and (even in a development build) no quick sign-in; the sign-in
 *                 and register pages show the website link instead of the forms. In local mode
 *                 both buttons and the forms stay. A game session that ends under a signed-in
 *                 page (a 401) goes through the website's sign-in route back to this page in
 *                 website mode, and stays on the page in local mode.
 * Depends on:     @testing-library/react, ../shell/AppShell, ../shell/session, ./WebsiteSignIn
 * Spec:           docs/spec/07-integration-architecture.md §2.3; docs/spec/03-security-architecture.md §2.2
 */
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { AppShell } from '../shell/AppShell.js';
import { SessionProvider } from '../shell/session.js';
import { api } from '../shell/http.js';
import { leavePage, websiteSignInHref } from './WebsiteSignIn.js';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  window.location.hash = '';
});

const SIGN_IN = '/games/bingo/auth/website';

// What both servers send alike: the CSRF token, the switches, the mode and its sign-in route.
const sessionOf = (mode: 'local' | 'website') => ({
  csrfToken: 'x',
  features: { guests: true },
  authMode: mode,
  ...(mode === 'website' ? { signInPath: SIGN_IN } : {}),
});

// No motion query matches: the shell renders as on a plain screen.
function stubMatchMedia(): void {
  vi.stubGlobal('matchMedia', () => ({
    matches: false,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
}

// A server in that mode for a visitor without a session; the requests the client sent.
function serve(mode: 'local' | 'website'): string[] {
  const session = {
    signedIn: false,
    kind: null,
    account: null,
    permissions: [],
    ...sessionOf(mode),
  };
  const sent: string[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string, init?: RequestInit) => {
      sent.push(`${init?.method ?? 'GET'} ${url}`);
      return Promise.resolve(
        new Response(JSON.stringify(url.endsWith('/session') ? session : { matches: [] })),
      );
    }),
  );
  stubMatchMedia();
  return sent;
}

async function renderShell(): Promise<void> {
  render(
    <SessionProvider>
      <AppShell dev />
    </SessionProvider>,
  );
  await act(async () => {
    await Promise.resolve();
  });
  // The bar shows its account once the session (and with it the mode) is known.
  await waitFor(() => {
    expect(document.querySelector('[data-session="known"]')).not.toBeNull();
  });
}

describe('signing in in website mode (D37)', () => {
  it('offers one "Sign in" to the website with this page as next, no register, no dev menu', async () => {
    window.location.hash = '#/match/ABC123';
    serve('website');
    await renderShell();
    const signIn = await screen.findByTestId('sign-in');
    expect(signIn.getAttribute('href')).toBe(
      `${SIGN_IN}/login?next=${encodeURIComponent('/games/bingo/#/match/ABC123')}`,
    );
    expect(screen.queryByTestId('register')).toBeNull();
    expect(screen.queryByTestId('dev-menu')).toBeNull();
  });

  it('shows the website link instead of the register form', async () => {
    window.location.hash = '#/register';
    serve('website');
    await renderShell();
    expect((await screen.findByTestId('website-sign-in')).textContent).toContain(
      'Seasonal Entertainment account',
    );
    expect(screen.queryByLabelText(/password/i)).toBeNull();
  });

  it('watches as a guest in website mode: one guest session for a visitor without one', async () => {
    const sent = serve('website');
    await renderShell();
    await screen.findByTestId('sign-in');
    expect(sent.filter((r) => r.startsWith('POST') && r.endsWith('/auth/guest'))).toHaveLength(1);
  });

  it('asks for no guest session in local mode', async () => {
    const sent = serve('local');
    await renderShell();
    await screen.findByTestId('register');
    expect(sent.filter((r) => r.endsWith('/auth/guest'))).toEqual([]);
  });

  it('keeps both buttons in local mode', async () => {
    serve('local');
    await renderShell();
    expect((await screen.findByTestId('sign-in')).getAttribute('href')).toBe('#/sign-in');
    expect(screen.getByTestId('register')).toBeTruthy();
  });

  it('goes to the website login with this page, or the lobby from a page without a hash', () => {
    expect(websiteSignInHref(SIGN_IN, '')).toBe(
      `${SIGN_IN}/login?next=${encodeURIComponent('/games/bingo/#/')}`,
    );
    expect(websiteSignInHref(SIGN_IN, '#/match/ABC123')).toBe(
      `${SIGN_IN}/login?next=${encodeURIComponent('/games/bingo/#/match/ABC123')}`,
    );
  });
});

// A signed-in session of that mode; every other request answers as without a session: a POST
// 403 CSRF_INVALID (the CSRF check runs first), anything else 401 (the game session ended).
function serveEnded(mode: 'local' | 'website'): void {
  const session = {
    signedIn: true,
    kind: 'admin',
    account: { id: 'a1', displayName: 'Idle_Admin' },
    permissions: ['match.create'],
    ...sessionOf(mode),
  };
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string, init?: RequestInit) => {
      if (url.endsWith('/session')) return Promise.resolve(new Response(JSON.stringify(session)));
      const post = (init?.method ?? 'GET') === 'POST';
      const code = post ? 'CSRF_INVALID' : 'SIGN_IN_REQUIRED';
      return Promise.resolve(new Response(JSON.stringify({ code }), { status: post ? 403 : 401 }));
    }),
  );
  stubMatchMedia();
}

describe('a game session that ended while the website still knows the player', () => {
  it('signs in again through the website and comes back to this page (website mode)', async () => {
    window.location.hash = '#/host/new';
    serveEnded('website');
    const to = vi.spyOn(leavePage, 'to').mockImplementation(() => undefined);
    await renderShell();
    await screen.findByTestId('signed-in-as');
    await api('/matches', { method: 'POST', body: {} }).catch(() => undefined);
    expect(to).toHaveBeenCalledWith(
      `${SIGN_IN}?next=${encodeURIComponent('/games/bingo/#/host/new')}`,
    );
    await api('/matches/X/state').catch(() => undefined);
    expect(to).toHaveBeenCalledTimes(2);
  });

  it('stays on the page in local mode (its own sign-in)', async () => {
    serveEnded('local');
    const to = vi.spyOn(leavePage, 'to').mockImplementation(() => undefined);
    await renderShell();
    await screen.findByTestId('signed-in-as');
    await api('/matches', { method: 'POST', body: {} }).catch(() => undefined);
    expect(to).not.toHaveBeenCalled();
  });
});
