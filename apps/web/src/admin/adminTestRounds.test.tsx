// @vitest-environment jsdom
/**
 * @file   apps/web/src/admin/adminTestRounds.test.tsx
 * @module web/admin
 * @brief  Test rounds on the client (K139): the badge, the "Coming soon" notice, the admin's delete.
 *
 * Responsibility: the kit's TEST badge shows for a test round only; the shell shows the kit's
 *                 notice in place of the game when the session may not enter, and the game
 *                 when it may; the Overview lists test rounds with a "Delete" that asks once
 *                 more before it sends the DELETE, and "Delete all test rounds" likewise.
 * Depends on:     @testing-library/react, ../components/TestMark, ../shell/AppShell,
 *                 ../shell/session, ./AdminTestRounds, ../test/browserStubs
 * Spec:           kit docs/HANDBOOK.md "Test rounds"
 */
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { stubMatchMedia } from '../test/browserStubs.js';
import { TestMark } from '../components/TestMark.js';
import { AppShell } from '../shell/AppShell.js';
import { SessionProvider } from '../shell/session.js';
import { AdminTestRounds } from './AdminTestRounds.js';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  window.location.hash = '';
});

const flush = () =>
  act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });

describe('the TEST badge', () => {
  it('shows for a test round and for nothing else', () => {
    render(<TestMark round />);
    expect(screen.getByTestId('test-badge').textContent).toContain('TEST');
    cleanup();
    render(
      <>
        <TestMark round={false} />
        <TestMark round={undefined} />
      </>,
    );
    expect(screen.queryByTestId('test-badge')).toBeNull();
  });
});

// The shell with this session answer; every other request answers an empty list.
async function shellWith(testRounds: object | undefined): Promise<void> {
  const session = {
    signedIn: true,
    account: { id: 'a', displayName: 'Mona' },
    permissions: [],
    csrfToken: 'x',
    ...(testRounds === undefined ? {} : { testRounds }),
  };
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string) =>
      Promise.resolve(
        new Response(JSON.stringify(url.endsWith('/session') ? session : { items: [] })),
      ),
    ),
  );
  stubMatchMedia();
  render(
    <SessionProvider>
      <AppShell dev={false} />
    </SessionProvider>,
  );
  await flush();
}

describe('"Coming soon" (K139)', () => {
  it("shows the kit's notice in place of the game to someone who may not enter", async () => {
    await shellWith({ testersOnly: true, mayEnter: false, mayTest: false });
    expect(screen.getByTestId('testers-only')).toBeTruthy();
    expect(screen.queryByRole('heading', { name: 'Lobby' })).toBeNull();
  });

  it('shows the game to a tester while it is "Coming soon", and when it is open', async () => {
    await shellWith({ testersOnly: true, mayEnter: true, mayTest: true });
    expect(screen.queryByTestId('testers-only')).toBeNull();
    expect(screen.getByRole('heading', { name: 'Lobby' })).toBeTruthy();
    cleanup();
    await shellWith(undefined);
    expect(screen.queryByTestId('testers-only')).toBeNull();
  });
});

const rounds = [
  { code: 'TST001', title: 'Try it', status: 'lobby', host: 'Hugo' },
  { code: 'TST002', title: 'Try again', status: 'finished', host: null },
];

function serve(): string[] {
  const sent: string[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string, init?: RequestInit) => {
      sent.push(`${init?.method ?? 'GET'} ${url}`);
      return Promise.resolve(new Response(null, { status: 204 }));
    }),
  );
  return sent;
}

describe('the admin list of test rounds', () => {
  it('lists them with the badge and a delete that asks once more', async () => {
    const sent = serve();
    const changed = vi.fn();
    render(
      <SessionProvider>
        <AdminTestRounds rounds={rounds} onChanged={changed} />
      </SessionProvider>,
    );
    expect(screen.getAllByTestId('test-badge')).toHaveLength(2);
    const row = within(screen.getByTestId('admin-test-TST001'));
    fireEvent.click(row.getByRole('button', { name: 'Delete' }));
    // Asked once more: nothing was sent yet, and "Keep" takes it back.
    expect(sent.filter((s) => s.startsWith('DELETE'))).toEqual([]);
    fireEvent.click(row.getByRole('button', { name: 'Keep' }));
    expect(row.queryByRole('button', { name: 'Yes, delete' })).toBeNull();
    fireEvent.click(row.getByRole('button', { name: 'Delete' }));
    fireEvent.click(row.getByRole('button', { name: 'Yes, delete' }));
    await flush();
    expect(sent).toContain('DELETE /api/v1/admin/test-rounds/TST001');
    expect(changed).toHaveBeenCalledTimes(1);
  });
});

describe('a delete of the admin list that is refused or that takes them all', () => {
  it("shows a refused delete under the question in the game's words, and keeps the question", async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() =>
        Promise.resolve(
          new Response(JSON.stringify({ code: 'STEP_UP_REQUIRED' }), { status: 403 }),
        ),
      ),
    );
    render(
      <SessionProvider>
        <AdminTestRounds rounds={rounds} onChanged={() => undefined} />
      </SessionProvider>,
    );
    const row = within(screen.getByTestId('admin-test-TST001'));
    fireEvent.click(row.getByRole('button', { name: 'Delete' }));
    fireEvent.click(row.getByRole('button', { name: 'Yes, delete' }));
    await flush();
    expect(row.getByRole('alert').textContent).toBe(
      'Confirm it is you with your second step first.',
    );
    expect(row.getByRole('button', { name: 'Yes, delete' })).toBeTruthy();
  });

  it('deletes all of them after the second question, and offers nothing without any', async () => {
    const sent = serve();
    render(
      <SessionProvider>
        <AdminTestRounds rounds={rounds} onChanged={() => undefined} />
      </SessionProvider>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Delete all test rounds' }));
    fireEvent.click(screen.getByRole('button', { name: 'Yes, delete' }));
    await flush();
    expect(sent).toContain('DELETE /api/v1/admin/test-rounds');
    cleanup();
    render(
      <SessionProvider>
        <AdminTestRounds rounds={[]} onChanged={() => undefined} />
      </SessionProvider>,
    );
    expect(screen.queryByRole('button', { name: 'Delete all test rounds' })).toBeNull();
    expect(screen.getByText('There is no test round.')).toBeTruthy();
  });
});
