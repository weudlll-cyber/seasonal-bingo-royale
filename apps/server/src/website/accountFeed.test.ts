/**
 * @file   apps/server/src/website/accountFeed.test.ts
 * @module server/website
 * @brief  The account feed's guarded fetch: the installer's feed address is accepted, nothing else is (audit 03-13).
 *
 * Responsibility: with the installer's default `http://site:3800/api/games/bingo/account-changes` the
 *                 guard lets the feed's own origin through (the request then fails only because the
 *                 name `site` does not resolve here, never by a rule); another host, and another
 *                 port of the same host over plain http, are refused.
 * Depends on:     vitest, ./accountFeed
 * Spec:           docs/spec/07-integration-architecture.md §2.4
 */
import { describe, expect, it } from 'vitest';

import { feedFetch } from './accountFeed.js';

const INSTALLER_URL = 'http://site:3800/api/games/bingo/account-changes';

// The message the guard gives, or the network's own error when the guard let the request go out.
async function outcome(guarded: ReturnType<typeof feedFetch>, url: string): Promise<string> {
  try {
    await guarded(url, { headers: { accept: 'application/json' } });
    return 'answered';
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
}

describe('the account feed fetch', () => {
  it("lets the installer's http address through the guard (it is the configured origin)", async () => {
    const message = await outcome(feedFetch(INSTALLER_URL), `${INSTALLER_URL}?since=0`);
    expect(message).not.toMatch(/must be https|not one this call|not an address|not public/);
  });

  it('refuses another host, over plain http or https alike', async () => {
    const path = '3800/api/games/bingo/account-changes?since=0';
    expect(await outcome(feedFetch(INSTALLER_URL), `http://elsewhere:${path}`)).toBe(
      'the address must be https',
    );
    expect(await outcome(feedFetch(INSTALLER_URL), `https://elsewhere:${path}`)).toBe(
      'the host is not one this call may use',
    );
  });

  it('refuses plain http on another port of the same host', async () => {
    const message = await outcome(feedFetch(INSTALLER_URL), 'http://site:3900/x?since=0');
    expect(message).toBe('the address must be https');
  });
});
