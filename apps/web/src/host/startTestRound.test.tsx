// @vitest-environment jsdom
/**
 * @file   apps/web/src/host/startTestRound.test.tsx
 * @module web/host
 * @brief  The host's "Test round" switch at the start of a round (K139).
 *
 * Responsibility: the start form shows the kit's switch to a host or an admin only (the session's
 *                 `maySetTestRound`), off by default; on, the body carries `testRound: true` and no
 *                 website listing, and the website box disappears; while the game is testers-only
 *                 the switch is on and locked. The host console of a test round has no website
 *                 box. The server decides everything else (the client computes nothing).
 * Depends on:     @testing-library/react, ../test/matchFixture, ./StartMatch, ./startForm, ./HostConsole
 * Spec:           docs/concepts/kit-adoption.md §19; kit docs/HANDBOOK.md "Test rounds"
 */
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  matchSummary,
  serveMatch,
  serveWithLimits,
  show,
  START_PRESETS,
} from '../test/matchFixture.js';
import { HostConsole } from './HostConsole.js';
import { initialValues, startBody } from './startForm.js';
import { StartMatch } from './StartMatch.js';

vi.mock('../game/socket.js', () => ({
  gameSocket: () => ({ on: () => undefined, off: () => undefined, connected: false }),
  intent: () => Promise.resolve({ ok: true }),
  resetSocket: () => undefined,
}));

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

interface TestRounds {
  readonly testersOnly: boolean;
  readonly mayEnter: boolean;
  readonly mayTest: boolean;
  readonly maySetTestRound: boolean;
}

// The start page for a session in website mode with these test-round facts.
async function startPage(testRounds: TestRounds): Promise<void> {
  const served = serveWithLimits();
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init?: RequestInit) => {
      const r = await (served as unknown as (u: string, i?: RequestInit) => Promise<Response>)(
        url,
        init,
      );
      if (!url.endsWith('/session')) return r;
      const session = (await r.json()) as object;
      return new Response(JSON.stringify({ ...session, authMode: 'website', testRounds }));
    }),
  );
  await show(<StartMatch />);
}

const OPEN: TestRounds = {
  testersOnly: false,
  mayEnter: true,
  mayTest: true,
  maySetTestRound: true,
};

describe('the start form', () => {
  it('sends testRound only when the switch is on, and then no website listing', () => {
    const preset = START_PRESETS[0];
    if (preset === undefined) throw new Error('no preset');
    const values = initialValues(preset, new Date());
    expect('testRound' in startBody(values, preset, 0)).toBe(false);
    const on = startBody({ ...values, website: true, testRound: true }, preset, 0);
    expect(on).toMatchObject({ testRound: true });
    expect('showOnWebsite' in on).toBe(false);
  });

  it('shows the switch, off, to a host and hides the website box once it is on', async () => {
    await startPage(OPEN);
    const row = screen.getByTestId('create-test-round');
    const toggle = row.querySelector('[role="switch"]') as HTMLElement;
    expect(toggle.getAttribute('aria-checked')).toBe('false');
    expect(screen.getByTestId('create-website')).toBeTruthy();
    fireEvent.click(toggle);
    expect(toggle.getAttribute('aria-checked')).toBe('true');
    expect(screen.queryByTestId('create-website')).toBeNull();
  });

  it('shows no switch to someone who may not set it', async () => {
    await startPage({ ...OPEN, maySetTestRound: false });
    expect(screen.queryByTestId('create-test-round')).toBeNull();
  });

  it('has the switch on and locked while the game is testers-only', async () => {
    await startPage({ ...OPEN, testersOnly: true });
    const toggle = screen.getByTestId('create-test-round').querySelector('[role="switch"]');
    expect(toggle?.getAttribute('aria-checked')).toBe('true');
    expect((toggle as HTMLButtonElement).disabled).toBe(true);
  });
});

describe('the host console', () => {
  it('has no website box on a test round', async () => {
    const answers = serveMatch(matchSummary({ youHost: true, testRound: true })) as unknown as (
      url: string,
      init?: RequestInit,
    ) => Promise<Response>;
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        const r = await answers(url, init);
        if (!url.endsWith('/session')) return r;
        const session = (await r.json()) as object;
        return new Response(JSON.stringify({ ...session, authMode: 'website' }));
      }),
    );
    await show(<HostConsole code="MATCH1" />);
    expect(screen.queryByTestId('host-website')).toBeNull();
  });
});
