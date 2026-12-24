/**
 * @file   e2e/websiteApi.ts
 * @module e2e
 * @brief  The stand-in website's stack for a spec, and a member as page or API client.
 *
 * Responsibility: what the specs behind ./websiteStack share: the hooks that start the stack with
 *                 its members and remove their accounts after (chromium only), a member's signed-in
 *                 page, and a member as an API client with the CSRF token on each write.
 * Used by:        the specs that run against the stand-in website
 * Depends on:     @playwright/test, ./websiteStack, ./fromThisSite, ./acceptance/websiteSweep
 * Spec:           docs/spec/07-integration-architecture.md §6b
 */
import {
  expect,
  request,
  test,
  type APIRequestContext,
  type Browser,
  type Page,
} from '@playwright/test';

import { BASE, signInMember } from './acceptance/websiteSweep.js';
import { FROM_THIS_SITE } from './fromThisSite.js';
import { startWebsiteStack, type WebsiteStack } from './websiteStack.js';

export interface StackMember {
  readonly id: number;
  readonly name: string;
  readonly canHost: boolean;
}

export interface Site {
  readonly stack: WebsiteStack;
  memberPage(browser: Browser, id: number): Promise<Page>;
}

// Registers the hooks of the spec file: the stack and its members before, the accounts removed
// and the stack closed after. `why` is the reason a browser other than chromium skips.
export function websiteStackHooks(why: string, members: readonly StackMember[]): Site {
  let stack: WebsiteStack | undefined;
  const current = (): WebsiteStack => {
    if (stack === undefined) throw new Error('the website stack is not started');
    return stack;
  };
  test.beforeAll(async ({ browserName }) => {
    test.skip(browserName !== 'chromium', why);
    test.setTimeout(4 * 60_000);
    stack = await startWebsiteStack();
    for (const m of members) stack.addMember({ ...m, role: 'member' });
  });
  test.afterAll(async ({ browserName }) => {
    if (browserName !== 'chromium') return;
    await current().removeAccounts();
    await current().close();
  });
  return {
    get stack() {
      return current();
    },
    async memberPage(browser, id) {
      const page = await (await browser.newContext({ bypassCSP: true })).newPage();
      await signInMember(page, current(), id);
      return page;
    },
  };
}

// A website member as an API client, for the steps of a host or a player.
export async function memberApi(stack: WebsiteStack, id: number): Promise<APIRequestContext> {
  // The website's cookie in the context's jar, beside the game's own once it signs in.
  const { name, value } = stack.cookieOf(id);
  const cookie = { name, value, domain: '127.0.0.1', path: '/', expires: -1 };
  const ctx = await request.newContext({
    baseURL: stack.origin,
    storageState: {
      cookies: [{ ...cookie, httpOnly: false, secure: false, sameSite: 'Lax' as const }],
      origins: [],
    },
  });
  expect((await ctx.get(`${BASE}/auth/website`)).ok()).toBe(true);
  return ctx;
}

// A write to the game's API with the session's CSRF token and what a browser says of its origin.
export async function apiPost(ctx: APIRequestContext, url: string, data: unknown) {
  const { csrfToken } = (await (await ctx.get(`${BASE}/api/v1/session`)).json()) as {
    csrfToken: string;
  };
  return ctx.post(`${BASE}/api/v1${url}`, {
    data,
    headers: { ...FROM_THIS_SITE, 'x-csrf-token': csrfToken },
  });
}
