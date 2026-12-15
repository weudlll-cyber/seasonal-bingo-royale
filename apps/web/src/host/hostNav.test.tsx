// @vitest-environment jsdom
/**
 * @file   apps/web/src/host/hostNav.test.tsx
 * @module web/host
 * @brief  The host finds the console again: Manage in the lobby, Your matches, host link (POLISH-1).
 *
 * Responsibility: the lobby shows "Manage" (to #/host/<code>) instead of Join for a match
 *                 the server says the viewer hosts, and the match code on every card; "Your
 *                 matches" lists only the viewer's open or running matches and is hidden
 *                 when there are none; "Host console" shows only for the host, and not
 *                 in the waiting room (the console opens in its own tab, QUICKTEST-GUIDE-2); the
 *                 console in the lobby says the match is open and gives its code (LOOK-1);
 *                 a player on #/host/<code> sees no controls.
 * Depends on:     @testing-library/react, ../game/Lobby, ../game/HostLink, ../game/MatchScreen, ./YourMatches,
 *                 ./HostConsole, ../test/matchFixture, ../game/useLiveMatch,
 *                 ../test/quickTestFixture, ../shell/session
 * Spec:           docs/spec/05-api-design.md §2.3; docs/spec/01-game-design.md §13
 */
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { HostLink } from '../game/HostLink.js';
import { Lobby } from '../game/Lobby.js';
import { MatchScreen } from '../game/MatchScreen.js';
import type { MatchSummary } from '../game/useLiveMatch.js';
import { matchSummary } from '../test/matchFixture.js';
import { royaleFixture } from '../test/quickTestFixture.js';
import { SessionProvider } from '../shell/session.js';
import { HostConsole } from './HostConsole.js';
import { YourMatches } from './YourMatches.js';

vi.mock('../game/socket.js', () => ({
  gameSocket: () => ({ on: () => undefined, off: () => undefined, connected: false }),
  intent: () => Promise.resolve({ ok: true }),
  resetSocket: () => undefined,
}));

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function summary(code: string, over: Partial<MatchSummary> = {}): MatchSummary {
  return matchSummary({ id: code, code, title: `Match ${code}`, ...over });
}

function serve(body: (url: string) => unknown): void {
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string) => Promise.resolve(new Response(JSON.stringify(body(url))))),
  );
}

const session = {
  signedIn: true,
  account: { id: 'h', displayName: 'dev-host' },
  permissions: ['match.join', 'match.create'],
  csrfToken: 'x',
};

async function show(ui: React.ReactElement): Promise<void> {
  render(<SessionProvider>{ui}</SessionProvider>);
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

describe('lobby and your matches', () => {
  const matches = [
    summary('MINE01', { youHost: true }),
    summary('OTHER1'),
    summary('DONE01', { youHost: true, status: 'finished' }),
  ];

  it("shows Manage for the viewer's own match, Join for others, and every code", async () => {
    serve((url) => (url.endsWith('/session') ? session : { matches }));
    await show(<Lobby />);
    expect(screen.getByTestId('manage-MINE01').getAttribute('href')).toBe('#/host/MINE01');
    expect(screen.queryByTestId('join-MINE01')).toBeNull();
    expect(screen.getByTestId('join-OTHER1')).toBeTruthy();
    expect(screen.queryByTestId('manage-OTHER1')).toBeNull();
    expect(screen.getByTestId('code-OTHER1').textContent).toBe('Code OTHER1');
    expect(screen.queryByTestId('manage-DONE01')).toBeNull();
  });

  it('lists only open or running matches of the viewer, and hides itself when none', async () => {
    serve((url) => (url.endsWith('/session') ? session : { matches }));
    await show(<YourMatches />);
    expect(screen.getByTestId('your-manage-MINE01')).toBeTruthy();
    expect(screen.queryByTestId('your-manage-OTHER1')).toBeNull();
    expect(screen.queryByTestId('your-manage-DONE01')).toBeNull();
    cleanup();
    serve((url) => (url.endsWith('/session') ? session : { matches: [summary('OTHER1')] }));
    await show(<YourMatches />);
    expect(screen.queryByTestId('your-matches')).toBeNull();
  });
});

describe('the host link on a phone', () => {
  // Owner answer of 2026-12-15: on a phone the button stands on a line under the title, so it no
  // longer takes the title's room: it has a box of its own (arena.css puts that box on its own
  // line); LIVE stays beside the title.
  it('gives the host link a box of its own for the phone, with LIVE apart from it', async () => {
    // The stacked screen: a phone window, the kit's phone view (useDockView).
    vi.stubGlobal('innerWidth', 390);
    vi.stubGlobal('innerHeight', 844);
    const match = summary('RUN01', { youHost: true, status: 'running' });
    serve((url) =>
      url.endsWith('/session')
        ? session
        : { match, seq: 0, since: 0, me: null, view: royaleFixture() },
    );
    await show(<MatchScreen code="RUN01" />);
    const link = screen.getByTestId('open-host-console');
    expect(link.parentElement?.className).toBe('arena-head__host');
    expect(link.closest('.arena-head')?.querySelector('.sk-badge-live')).not.toBeNull();
  });
});

describe('host console and host link', () => {
  it('shows the host link only to the host', () => {
    const { rerender } = render(<HostLink match={summary('A', { youHost: true })} />);
    const link = screen.getByTestId('open-host-console');
    // The same small secondary control on every screen (owner decision of 2026-11-30).
    expect(link.textContent).toBe('Host console');
    expect(link.className).toBe('sk-btn');
    expect(link.getAttribute('href')).toBe('#/host/A');
    // D25: a new tab; the player screen stays where it is.
    expect(link.getAttribute('target')).toBe('_blank');
    expect(link.getAttribute('rel')).toBe('noopener');
    rerender(<HostLink match={summary('A', { youHost: false })} />);
    expect(screen.queryByTestId('open-host-console')).toBeNull();
  });

  it('keeps the host link out of the waiting room', async () => {
    const match = summary('WAIT01', { youHost: true });
    serve((url) =>
      url.endsWith('/session')
        ? session
        : { match, seq: 0, since: 0, me: null, view: royaleFixture() },
    );
    await show(<MatchScreen code="WAIT01" />);
    expect(screen.getByTestId('waiting-room')).toBeTruthy();
    expect(screen.queryByTestId('open-host-console')).toBeNull();
  });

  it('tells the host the match is open and where players find it', async () => {
    serve((url) =>
      url.endsWith('/session')
        ? session
        : {
            match: summary('OPEN01', { youHost: true }),
            seq: 0,
            since: 0,
            me: null,
            view: royaleFixture(),
          },
    );
    await show(<HostConsole code="OPEN01" />);
    expect(screen.getByTestId('open-match-notice').textContent).toBe(
      'Your match is open — players can join now from the lobby (code OPEN01).',
    );
  });

  it('gives a player on #/host/<code> no controls', async () => {
    const view = royaleFixture();
    serve((url) =>
      url.endsWith('/session')
        ? session
        : { match: summary('XYZ'), seq: 0, since: 0, me: null, view },
    );
    await show(<HostConsole code="XYZ" />);
    expect(screen.getByTestId('not-your-match')).toBeTruthy();
    expect(screen.queryByTestId('start-match')).toBeNull();
    expect(screen.queryByTestId('host-draw-next')).toBeNull();
    expect(screen.queryByTestId('fill-bots')).toBeNull();
  });
});

describe('the host notice of a match nobody can join', () => {
  it('does not invite players into a full match, and says nothing more once it starts', async () => {
    const full = { full: true, youHost: true };
    for (const [match, notice] of [
      [summary('FULL01', full), 'Your match is full — nobody else can join (code FULL01).'],
      [summary('GO0001', { ...full, startsAt: Date.now() + 9_000 }), null],
    ] as const) {
      serve((url) =>
        url.endsWith('/session')
          ? session
          : { match, seq: 0, since: 0, me: null, view: royaleFixture() },
      );
      await show(<HostConsole code={match.code} />);
      expect(screen.queryByTestId('open-match-notice')?.textContent ?? null).toBe(notice);
      expect(screen.queryByTestId('fill-bots')).toBeNull();
      expect(screen.queryByTestId('host-start-rule') === null).toBe(match.startsAt !== null);
      cleanup();
    }
  });
});
