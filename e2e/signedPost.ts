/**
 * @file   e2e/signedPost.ts
 * @module e2e
 * @brief  One signed POST to the game's API for every spec and helper that writes as a signed-in account.
 *
 * Responsibility: the write as the client sends it: the session's CSRF token (waited for: a sign-in
 *                 still finishing can replace the session for a moment with one that has none), what a
 *                 browser says of where the write comes from (./fromThisSite, and the page's `origin`
 *                 when the caller names it), and, on request, a wait of as long as the server says
 *                 when a write is over its limit (429). A spec is a development tool: a new match
 *                 without a preset says so (an organizer creates one only from a development tool,
 *                 2026-11-21); `devTools: undefined` sends the organizer's own.
 * Depends on:     @playwright/test, ./fromThisSite
 * Used by:        ./realGame, ./acceptance/websiteSweep, ./websiteApi, ./ownerViewDrive,
 *                 ./reviewFixtures
 * Spec:           docs/spec/03-security-architecture.md §8
 */
import { setTimeout as sleep } from 'node:timers/promises';

import { expect, type APIRequestContext, type APIResponse } from '@playwright/test';

import { FROM_THIS_SITE } from './fromThisSite.js';

export interface SignedPostOptions {
  // Where the game's API lives: what comes before "/api/v1" (nothing for a page of the game itself).
  readonly base?: string;
  // Sent as the `origin` header (a write that goes through the website's address).
  readonly origin?: string;
  // Over the server's limit: wait as long as the answer says, then write again.
  readonly waitOn429?: boolean;
}

// The session's CSRF token, waited for.
async function csrfOf(request: APIRequestContext, base: string): Promise<string> {
  let token: string | null = null;
  await expect
    .poll(async () => {
      const session = (await (await request.get(`${base}/api/v1/session`)).json()) as {
        csrfToken?: string | null;
      };
      token = session.csrfToken ?? null;
      return token;
    })
    .not.toBeNull();
  return String(token);
}

// POSTs `data` to `${options.base}${path}` ("/api/v1/…") as the request context's signed-in account.
export async function signedPost(
  request: APIRequestContext,
  path: string,
  data: unknown,
  options: SignedPostOptions = {},
): Promise<APIResponse> {
  const base = options.base ?? '';
  const csrfToken = await csrfOf(request, base);
  const d = data as Record<string, unknown>;
  const body =
    path === '/api/v1/matches' && !('preset' in d) && !('devTools' in d)
      ? { ...d, devTools: true }
      : d;
  const response = await request.post(`${base}${path}`, {
    headers: {
      ...FROM_THIS_SITE,
      ...(options.origin === undefined ? {} : { origin: options.origin }),
      'x-csrf-token': csrfToken,
    },
    data: body,
  });
  if (options.waitOn429 !== true || response.status() !== 429) return response;
  await sleep(Number(response.headers()['retry-after'] ?? 5) * 1_000);
  return signedPost(request, path, data, options);
}
