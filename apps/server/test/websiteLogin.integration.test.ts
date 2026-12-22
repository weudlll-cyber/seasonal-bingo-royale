/**
 * @file   apps/server/test/websiteLogin.integration.test.ts
 * @module server/test
 * @brief  Website mode: players sign in only through the website's proxy headers (D37).
 *
 * Responsibility: a server in website mode under /games/bingo/ (production settings). Pins: GET
 *                 /games/bingo/auth/website with the four headers from the trusted peer creates the
 *                 account (no password or e-mail), maps "may start games" to hosting, starts a
 *                 session, redirects to `next` (a foreign `next` goes to the base path); a later
 *                 sign-in follows a new name and roles; a duplicate name gets a suffix; a suspended
 *                 account is refused. Forged headers sign nobody in (untrusted peer, other route,
 *                 local mode). Registration, password sign-in, password reset, 2FA, dev sign-in and the local accounts list answer 404. Cookie lifetime =
 *                 session: 7 days in website mode, 30 standalone.
 * Depends on:     vitest, ../src/index (types), ./harness, ./websiteHelpers
 * Spec:           docs/spec/07-integration-architecture.md §2.1, §2.3; docs/spec/03-security-architecture.md §2.2
 */
import type { LightMyRequestResponse } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import type { App } from '../src/index.js';
import { buildOn, startHarness, stopHarness, SUITE_TIMEOUT_MS, type Harness } from './harness.js';
import {
  BASE,
  cookieOf,
  headersOf,
  sessionOf,
  signInAs as signInVia,
  WEBSITE,
  type Visitor,
} from './websiteHelpers.js';

let harness: Harness;
let local: App;

beforeAll(async () => {
  harness = await startHarness(WEBSITE);
  local = await buildOn(harness.pool, harness.container.getConnectionUri());
}, SUITE_TIMEOUT_MS);
afterAll(async () => {
  await local.fastify.close();
  await stopHarness(harness);
}, SUITE_TIMEOUT_MS);

// The proxy's request for the sign-in route, from `peer`.
const signInAs = (v: Visitor, peer = '127.0.0.1', next = `${BASE}#/`, app = harness.built) =>
  signInVia(app, v, { peer, next });
const session = (cookie: string | null, extra: Record<string, string> = {}) =>
  sessionOf(harness.built, cookie, extra);

const verifiedAt = async (accountId: string) =>
  (
    await harness.pool.query<{ v: Date | null; email: string | null; hash: string | null }>(
      'SELECT email_verified_at AS v, email, password_hash AS hash FROM sbr.accounts WHERE id = $1',
      [accountId],
    )
  ).rows[0];

describe('signing in through the website (D37)', () => {
  it('creates the account, maps the roles and redirects to the page', async () => {
    const r = await signInAs(
      { id: '1001', name: 'Walter', roles: 'member', verified: 'true', canHost: 'true' },
      '127.0.0.1',
      `${BASE}#/match/ABC123`,
    );
    expect(r.statusCode).toBe(302);
    expect(r.headers.location).toBe(`${BASE}#/match/ABC123`);
    const s = await session(cookieOf(r));
    expect(s).toMatchObject({
      signedIn: true,
      authMode: 'website',
      signInPath: `${BASE}auth/website`,
    });
    expect(s.account?.displayName).toBe('Walter');
    expect(s.permissions).toContain('match.create');
    expect(await verifiedAt(s.account?.id ?? '')).toMatchObject({ email: null, hash: null });
    expect((await verifiedAt(s.account?.id ?? ''))?.v).not.toBeNull();
  });

  it('follows a new name, recomputes the roles and the verification at the next sign-in', async () => {
    const r = await signInAs({ id: '1001', name: 'Walter W.', roles: 'member', verified: 'false' });
    const s = await session(cookieOf(r));
    expect(s.account?.displayName).toBe('Walter_W.');
    expect(s.permissions).not.toContain('match.create');
    expect(s.permissions).toContain('match.join');
    expect((await verifiedAt(s.account?.id ?? ''))?.v).toBeNull();
  });

  it('gives another website user with a taken name a numeric suffix', async () => {
    await signInAs({ id: '1002', name: 'Anna' });
    const r = await signInAs({ id: '1003', name: 'Anna' });
    expect((await session(cookieOf(r))).account?.displayName).toBe('Anna2');
  });

  it('sends a foreign next to the base path and refuses a suspended account', async () => {
    const away = await signInAs({ id: '1004', name: 'Bert' }, '127.0.0.1', 'https://evil.example/');
    expect(away.headers.location).toBe(BASE);
    const id = (await session(cookieOf(away))).account?.id;
    await harness.pool.query(`UPDATE sbr.accounts SET status = 'suspended' WHERE id = $1`, [id]);
    const refused = await signInAs({ id: '1004', name: 'Bert' });
    expect(refused.statusCode).toBe(403);
    expect(cookieOf(refused)).toBeNull();
  });
});

describe('forged identity headers (D37)', () => {
  it('sign nobody in from an untrusted peer', async () => {
    const r = await signInAs({ id: '1009', name: 'Mallory', roles: 'organiser' }, '10.0.0.9');
    expect(r.statusCode).toBe(403);
    expect(cookieOf(r)).toBeNull();
  });

  it('are ignored on another route', async () => {
    const s = await session(null, headersOf({ id: '1001', name: 'Walter', roles: 'organiser' }));
    expect(s.signedIn).toBe(false);
  });

  it('sign nobody in on a server in local mode, where the route does not exist', async () => {
    const r = await signInAs({ id: '1001', name: 'Walter' }, '127.0.0.1', '/#/', local);
    const there = await local.fastify.inject({
      method: 'GET',
      url: '/auth/website',
      headers: headersOf({ id: '1001', name: 'Walter' }),
    });
    expect([r.statusCode, there.statusCode]).toEqual([404, 404]);
    expect(cookieOf(there)).toBeNull();
    // Standalone has no account-changes feed; website mode without a sync token neither.
    expect([local.feed, harness.built.feed]).toEqual([null, null]);
  });
});

describe('what website mode switches off (D37)', () => {
  // Embedded in the website only the website's login is reachable: none of the game's own
  // login routes exists (owner decision of 2026-12-22; standalone keeps them, 2026-11-02).
  const POSTS = [
    ['auth/register', { email: 'a@b.cd', displayName: 'abc', password: 'x' }],
    ['auth/login', { email: 'a@b.cd', password: 'x' }],
    ['auth/password-reset', { email: 'a@b.cd' }],
    ['auth/password-reset/complete', { token: 'x'.repeat(30), password: 'x' }],
    ['auth/2fa/enrol', {}],
    ['auth/2fa/confirm', { code: '000000' }],
    ['auth/2fa/verify', { code: '000000' }],
    ['dev/sign-in', { as: 'host' }],
  ] as const;

  it.each(POSTS)('answers 404 for POST %s', async (url, payload) => {
    const r = await harness.built.fastify.inject({
      method: 'POST',
      url: `${BASE}api/v1/${url}`,
      payload,
    });
    expect(r.statusCode).toBe(404);
  });

  it('answers 404 for the local accounts list of the admin area', async () => {
    const r = await harness.built.fastify.inject({
      method: 'GET',
      url: `${BASE}api/v1/admin/accounts`,
    });
    expect(r.statusCode).toBe(404);
  });
});

describe('Discord steps from the website (2026-11-04)', () => {
  const encode = (value: unknown) => Buffer.from(JSON.stringify(value)).toString('base64url');
  const stepsOf = async (cookie: string | null) => {
    const id = (await session(cookie)).account?.id;
    const r = await harness.pool.query<{ steps: unknown }>(
      'SELECT steps FROM sbr.accounts WHERE id = $1',
      [id],
    );
    return r.rows[0]?.steps;
  };
  // The contract's icon path, exactly (the kit's check, docs/concepts/kit-adoption.md B4).
  const golden = {
    ladder: 'holder',
    name: 'Golden',
    icon: '/media/step-icons/0123456789abcdef0123456789abcdef.webp',
  };

  it('keeps the steps of the last sign-in, and none for an empty list', async () => {
    const first = await signInAs({ id: '1101', name: 'Stepper', steps: encode([golden]) });
    expect(await stepsOf(cookieOf(first))).toEqual([golden]);
    const none = await signInAs({ id: '1101', name: 'Stepper', steps: encode([]) });
    expect(await stepsOf(cookieOf(none))).toEqual([]);
  });

  it("names the member's own steps in the session answer, for the header (K56)", async () => {
    const r = await signInAs({ id: '1103', name: 'Badged', steps: encode([golden]) });
    expect((await session(cookieOf(r))).account).toMatchObject({ steps: [golden] });
  });

  it('signs in without steps when the header is not a valid steps list', async () => {
    const bad = encode([{ ladder: 'holder', name: 'X', icon: 'https://evil.example/x.png' }]);
    const r = await signInAs({ id: '1102', name: 'Shady', steps: bad });
    expect(r.statusCode).toBe(302);
    expect(await stepsOf(cookieOf(r))).toEqual([]);
  });
});

describe("the website's chat room (07 §6)", () => {
  it('names the room and the embed path in website mode, and nothing in local mode', async () => {
    expect((await session(null)).chat).toEqual({ path: '/embed/chat', room: 'bingo' });
    expect((await sessionOf(local, null, {}, '/')).chat).toBeUndefined();
  });
});

describe('guest sessions (same lengths in every game, 2026-11-09)', () => {
  // The absolute lifetime of the guest session a POST /auth/guest opens, in days.
  const guestDays = async (app: App, base: string): Promise<number> => {
    const r = await app.fastify.inject({
      method: 'POST',
      url: `${base}api/v1/auth/guest`,
      headers: { 'content-type': 'application/json' },
      payload: '{}',
    });
    expect(r.statusCode).toBe(201);
    const token = cookieOf(r)?.split('=')[1] ?? '';
    const row = await harness.pool.query<{ days: number }>(
      `SELECT extract(epoch FROM expires_at - created_at) / 86400 AS days
         FROM sbr.sessions WHERE token_hash = sha256(convert_to($1, 'UTF8'))`,
      [token],
    );
    return Math.round(Number(row.rows[0]?.days));
  };

  it('lasts 7 days in website mode, as a member session from the website sign-in', async () => {
    expect(await guestDays(harness.built, BASE)).toBe(7);
  });

  it('lasts 30 days standalone', async () => {
    expect(await guestDays(local, '/')).toBe(30);
  });

  // The session cookie's lifetime in days (its Max-Age), so the browser never keeps a cookie
  // the server has already ended.
  const cookieDays = (r: LightMyRequestResponse): number =>
    Number(r.cookies.find((c) => c.name.endsWith('sbr_session'))?.maxAge) / 86_400;
  const guestCookieDays = async (app: App, base: string): Promise<number> =>
    cookieDays(
      await app.fastify.inject({
        method: 'POST',
        url: `${base}api/v1/auth/guest`,
        headers: { 'content-type': 'application/json' },
        payload: '{}',
      }),
    );

  it('keeps its cookie as long as the session: 7 days in website mode, 30 standalone', async () => {
    expect(await guestCookieDays(harness.built, BASE)).toBe(7);
    expect(await guestCookieDays(local, '/')).toBe(30);
  });

  it("gives a member's session from the website sign-in a cookie of 7 days", async () => {
    const r = await signInAs({
      id: '1091',
      name: 'Cookie Member',
      roles: 'member',
      verified: 'true',
      canHost: 'false',
    });
    expect(r.statusCode).toBe(302);
    expect(cookieDays(r)).toBe(7);
  });
});
