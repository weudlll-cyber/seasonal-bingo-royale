/**
 * @file   apps/server/src/website/testersOnlyState.test.ts
 * @module server/website
 * @brief  "Coming soon" now: the newer of the sign-in's note and the season feed wins (K139).
 *
 * Responsibility: nothing known yet is testers-only (fail closed after a restart); the sign-in alone speaks without a feed; a feed read
 *                 after the sign-in beats it, a feed read before it does not; a feed never read
 *                 (`at` null) says nothing; standalone installs have no state at all.
 * Depends on:     vitest, ./testersOnlyState, ./testersOnlySetup, ../config/env
 * Spec:           kit docs/HANDBOOK.md "Test rounds"
 */
import type { TestersOnlyWatcher } from '@seasonal/kit/server';
import { describe, expect, it } from 'vitest';

import { loadEnv } from '../config/env.js';
import { testersOnlyOf } from './testersOnlySetup.js';
import { testersOnlyState } from './testersOnlyState.js';

const feed = (testersOnly: boolean, at: number | null): TestersOnlyWatcher => ({
  current: () => Promise.resolve({ testersOnly, at }),
});

describe('testersOnlyState', () => {
  it('is closed (testers-only) when nothing has spoken yet', async () => {
    expect(await testersOnlyState().current()).toBe(true);
    expect(await testersOnlyState({ watcher: feed(false, null) }).current()).toBe(true);
  });

  it('opens once the feed says false', async () => {
    expect(await testersOnlyState({ watcher: feed(false, 5) }).current()).toBe(false);
  });

  it('follows the sign-in alone when there is no feed', async () => {
    const state = testersOnlyState();
    state.noteSignIn(true);
    expect(await state.current()).toBe(true);
    state.noteSignIn(false);
    expect(await state.current()).toBe(false);
  });

  it('lets the newer of the feed and the sign-in win', async () => {
    let clock = 100;
    const older = testersOnlyState({ watcher: feed(false, 50), now: () => clock });
    older.noteSignIn(true);
    expect(await older.current()).toBe(true);
    clock = 10;
    const newer = testersOnlyState({ watcher: feed(false, 50), now: () => clock });
    newer.noteSignIn(true);
    expect(await newer.current()).toBe(false);
  });

  it('ignores a feed that was never read', async () => {
    const state = testersOnlyState({ watcher: feed(false, null) });
    state.noteSignIn(true);
    expect(await state.current()).toBe(true);
  });
});

describe('testersOnlyOf', () => {
  const env = (extra: Record<string, string>) =>
    loadEnv({
      NODE_ENV: 'test',
      SBR_DEV: '1',
      DATABASE_URL: 'postgres://u:p@127.0.0.1:1/x',
      ...extra,
    });

  it('has no state in standalone mode', () => {
    expect(testersOnlyOf(env({}))).toBeNull();
  });

  it('has a sign-in-only state for an http website address (the local preview)', () => {
    const state = testersOnlyOf(
      env({
        SBR_AUTH_MODE: 'website',
        SBR_PUBLIC_URL: 'http://127.0.0.1:4490/games/bingo/',
        SBR_TRUSTED_PROXIES: '127.0.0.1',
        SBR_WEBSITE_PROXY_SECRET: '5e'.repeat(32),
      }),
    );
    expect(state).not.toBeNull();
  });
});
