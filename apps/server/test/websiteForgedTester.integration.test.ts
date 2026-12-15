/**
 * @file   apps/server/test/websiteForgedTester.integration.test.ts
 * @module server/test
 * @brief  A forged "May test" (X-Acting-User-Can-Test) gives no tester rights (kit K154).
 *
 * Responsibility: a server in website mode under /games/bingo/. The sign-in with
 *                 X-Acting-User-Can-Test: true is refused without the proxy secret, with a wrong one
 *                 and from an address that is not the trusted proxy; no session, no account. A member
 *                 the proxy really signs in without "May test" gains nothing by sending the header
 *                 (and X-Game-Testers-Only) on a later request: the session says mayTest false and
 *                 the account keeps can_test false. The route that clears the header in front of
 *                 the game is checked in ./websiteRoute.integration.test. Its own file: the sign-in
 *                 is rate-limited per address, and the other website suites use up their minute.
 * Depends on:     vitest, ../src/auth/accounts, ./harness, ./websiteHelpers
 * Spec:           docs/spec/07-integration-architecture.md §2.3; docs/spec/03-security-architecture.md §2.2
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { deleteAccount } from '../src/auth/accounts.js';
import { startHarness, stopHarness, SUITE_TIMEOUT_MS, type Harness } from './harness.js';
import { cookieOf, sessionOf, signInAs, WEBSITE, type Visitor } from './websiteHelpers.js';

let harness: Harness;
const made: string[] = [];

beforeAll(async () => {
  harness = await startHarness(WEBSITE);
}, SUITE_TIMEOUT_MS);
afterAll(async () => {
  for (const id of made) await deleteAccount(harness.pool, id);
  await stopHarness(harness);
}, SUITE_TIMEOUT_MS);

const FORGER: Visitor = { id: '1402', name: 'Fritz', canTest: 'true', testersOnly: 'false' };

// The accounts the website's user id has here, with their "May test".
const canTestOf = async (websiteUserId: string) =>
  (
    await harness.pool.query<{ id: string; can_test: boolean }>(
      `SELECT a.id, a.can_test FROM sbr.accounts a
         JOIN sbr.external_identities e ON e.account_id = a.id WHERE e.subject = $1`,
      [websiteUserId],
    )
  ).rows;

describe('a forged "May test" (K154)', () => {
  it('signs nobody in without the proxy secret, with a wrong one or from another address', async () => {
    const none = await signInAs(harness.built, FORGER, { secret: null });
    const wrong = await signInAs(harness.built, FORGER, { secret: 'f'.repeat(64) });
    const outside = await signInAs(harness.built, FORGER, { peer: '203.0.113.9' });
    expect([none, wrong, outside].map((r) => r.statusCode)).toEqual([403, 403, 403]);
    expect([none, wrong, outside].map(cookieOf)).toEqual([null, null, null]);
    expect(await canTestOf(FORGER.id)).toEqual([]);
  });

  it('gives a member signed in without it nothing when a request carries it', async () => {
    const r = await signInAs(harness.built, { id: FORGER.id, name: FORGER.name });
    expect(r.statusCode).toBe(302);
    const forged = { 'x-acting-user-can-test': 'true', 'x-game-testers-only': 'false' };
    expect(await sessionOf(harness.built, cookieOf(r), forged)).toMatchObject({
      signedIn: true,
      testRounds: { mayTest: false },
    });
    const rows = await canTestOf(FORGER.id);
    made.push(...rows.map((row) => row.id));
    expect(rows.map((row) => row.can_test)).toEqual([false]);
  });
});
