/**
 * @file   apps/server/test/testRounds.integration.test.ts
 * @module server/test
 * @brief  Test rounds (K139): the "Coming soon" gate, the flag on a new match, every filter, the admin delete.
 *
 * Responsibility: a website-mode server (the website's address over http, so only the sign-in
 *                 speaks, no season feed). While the sign-in says "Coming soon": a member without
 *                 "May test" gets 403 TESTERS_ONLY from the API, a tester, a host and an admin
 *                 pass, a guest does not; the session answer says so. A match created while it
 *                 is on is a test round (column `test_round`, default false), one created while
 *                 it is off is not, and a test round never counts for the leaderboard or the
 *                 website. A test round is unknown to a plain member and a guest (list, state,
 *                 detail, join, my matches, verify, open rounds), shown to a tester with
 *                 `testRound: true`; it awards no league points and no badge and is not in the
 *                 profile; the admin deletes it (audited), a real round is out of that reach.
 * Depends on:     vitest, ../src/leaderboard/awards, ./harness, ./playToEnd, ./websiteHelpers
 * Spec:           docs/concepts/kit-adoption.md §19; kit docs/HANDBOOK.md "Test rounds (K139)"
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import type { LightMyRequestResponse } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { deleteAccount, registerAccount } from '../src/auth/accounts.js';
import type { App } from '../src/index.js';
import { buildOn, startHarness, stopHarness, SUITE_TIMEOUT_MS, type Harness } from './harness.js';
import { playToEnd } from './playToEnd.js';
import { signIn } from './session.js';
import {
  BASE,
  cookieOf,
  SECRET,
  sessionOf,
  signInAs,
  WEBSITE,
  type Visitor,
} from './websiteHelpers.js';

const MIGRATION = fileURLToPath(
  new URL('../src/db/migrations/0027_test_rounds.sql', import.meta.url),
);
let harness: Harness;
const made: string[] = [];

// The website's address over http: no season feed, the sign-in's note alone says "Coming soon".
const OVER_HTTP = { ...WEBSITE, SBR_PUBLIC_URL: `http://127.0.0.1${BASE}` };

beforeAll(async () => {
  harness = await startHarness(OVER_HTTP);
}, SUITE_TIMEOUT_MS);
afterAll(async () => {
  for (const id of made) await deleteAccount(harness.pool, id);
  await stopHarness(harness);
}, SUITE_TIMEOUT_MS);

const app = () => harness.built.fastify;
const ADMIN: Visitor = { id: '9001', name: 'Tessa Admin', roles: 'admin' };
const HOST: Visitor = { id: '9002', name: 'Hugo Host', canHost: 'true' };
const TESTER: Visitor = { id: '9003', name: 'Tina Tester', canTest: 'true' };
const MEMBER: Visitor = { id: '9004', name: 'Mona Member' };

interface Entered {
  readonly cookie: string;
  readonly get: (url: string) => Promise<LightMyRequestResponse>;
  readonly send: (
    method: 'POST' | 'DELETE',
    url: string,
    body?: object,
  ) => Promise<LightMyRequestResponse>;
}

// Signs in through the proxy; `soon` is the website's "Coming soon" on this sign-in.
async function enter(v: Visitor, soon: boolean): Promise<Entered> {
  const r = await signInAs(harness.built, { ...v, testersOnly: soon ? 'true' : 'false' });
  expect(r.statusCode).toBe(302);
  const cookie = cookieOf(r) ?? '';
  const csrf = (await sessionOf(harness.built, cookie)).csrfToken ?? '';
  const headers = { cookie, 'x-csrf-token': csrf };
  return {
    cookie,
    get: (url) => app().inject({ method: 'GET', url: `${BASE}api/v1/${url}`, headers }),
    send: (method, url, body) =>
      app().inject({
        method,
        url: `${BASE}api/v1/${url}`,
        headers,
        ...(body ? { payload: body } : {}),
      }),
  };
}

const ROUND = {
  title: 'Preview round',
  gameType: 'royale',
  drawMode: 'host',
  missedNumbers: { kind: 'noAutoMark' },
  maxPlayers: 8,
  preset: 'royale-realtime',
};

async function create(who: Entered): Promise<{ code: string; id: string }> {
  const r = await who.send('POST', 'matches', ROUND);
  expect(r.statusCode).toBe(201);
  return r.json<{ code: string; id: string }>();
}

const flagOf = async (code: string) =>
  (
    await harness.pool.query<{ t: boolean }>(
      'SELECT test_round AS t FROM sbr.matches WHERE code = $1',
      [code],
    )
  ).rows[0]?.t;

const listed = async (who: Entered, code: string) => (await who.get('matches')).body.includes(code);

describe('the migration', () => {
  it('adds the column with the default false, so no existing match becomes a test round', async () => {
    const col = await harness.pool.query<{ column_default: string; is_nullable: string }>(
      `SELECT column_default, is_nullable FROM information_schema.columns
        WHERE table_schema = 'sbr' AND table_name = 'matches' AND column_name = 'test_round'`,
    );
    expect(col.rows[0]).toEqual({ column_default: 'false', is_nullable: 'NO' });
  });

  it('runs on existing data: a match and an account from before read false', async () => {
    const before = await create(await enter(HOST, false));
    // Back to the schema before 0027, with the rows still there, then the migration again.
    await harness.pool.query(
      `ALTER TABLE sbr.matches DROP COLUMN test_round, DROP COLUMN removed_at;
       ALTER TABLE sbr.accounts DROP COLUMN can_test;`,
    );
    await harness.pool.query(readFileSync(MIGRATION, 'utf8'));
    const m = await harness.pool.query<{ t: boolean; r: Date | null }>(
      'SELECT test_round AS t, removed_at AS r FROM sbr.matches WHERE code = $1',
      [before.code],
    );
    expect(m.rows[0]).toEqual({ t: false, r: null });
    const a = await harness.pool.query('SELECT 1 FROM sbr.accounts WHERE can_test');
    expect(a.rowCount).toBe(0);
    // Only a test round may carry removed_at.
    await expect(
      harness.pool.query('UPDATE sbr.matches SET removed_at = now() WHERE code = $1', [
        before.code,
      ]),
    ).rejects.toThrow(/matches_removed_is_test/);
  });
});

describe('the gate while the website shows "Coming soon"', () => {
  it('lets a tester, a host and an admin in and keeps a member and a guest out', async () => {
    await enter(ADMIN, true);
    for (const v of [TESTER, HOST, ADMIN]) {
      const who = await enter(v, true);
      expect((await who.get('matches')).statusCode).toBe(200);
      const s = await sessionOf(harness.built, who.cookie);
      expect(s).toMatchObject({ testRounds: { testersOnly: true, mayEnter: true } });
    }
    const member = await enter(MEMBER, true);
    const refused = await member.get('matches');
    expect([refused.statusCode, refused.json<{ code: string }>().code]).toEqual([
      403,
      'TESTERS_ONLY',
    ]);
    expect(await sessionOf(harness.built, member.cookie)).toMatchObject({
      signedIn: true,
      testRounds: { testersOnly: true, mayEnter: false, mayTest: false },
    });
    // A guest never enters; the guest start itself stays open.
    const guestStart = await app().inject({
      method: 'POST',
      url: `${BASE}api/v1/auth/guest`,
      payload: {},
    });
    const guest = cookieOf(guestStart) ?? '';
    const asGuest = await app().inject({
      url: `${BASE}api/v1/matches`,
      headers: { cookie: guest },
    });
    expect(asGuest.statusCode).toBe(403);
    await harness.pool.query("DELETE FROM sbr.sessions WHERE kind = 'guest'");
  });

  it('opens again for everyone when the website says so on the next sign-in', async () => {
    const member = await enter(MEMBER, false);
    expect((await member.get('matches')).statusCode).toBe(200);
    expect(await sessionOf(harness.built, member.cookie)).toMatchObject({
      testRounds: { testersOnly: false, mayEnter: true },
    });
  });

  it('does not touch the public feeds for the website', async () => {
    await enter(ADMIN, true);
    const r = await app().inject({
      url: `${BASE}api/public/open-rounds`,
      headers: { 'x-sbr-proxy-secret': SECRET },
    });
    expect(r.statusCode).not.toBe(403);
  });
});

describe('the flag on a new match', () => {
  it('is false while the game is open and true while it is "Coming soon"', async () => {
    const open = await create(await enter(HOST, false));
    expect(await flagOf(open.code)).toBe(false);
    const soon = await create(await enter(HOST, true));
    expect(await flagOf(soon.code)).toBe(true);
    const row = await harness.pool.query<{ counts: boolean; site: boolean }>(
      `SELECT counts_for_leaderboard AS counts, show_on_website AS site FROM sbr.matches WHERE code = $1`,
      [soon.code],
    );
    // A test round counts nowhere and is not shown on the website, whatever was asked.
    expect(row.rows[0]).toEqual({ counts: false, site: false });
  });
});

describe('who sees a test round', () => {
  let code = '';
  beforeAll(async () => {
    code = (await create(await enter(HOST, true))).code;
  });

  it('shows it to a tester, a host and an admin with its mark, not to a member or a guest', async () => {
    await enter(MEMBER, false);
    for (const v of [TESTER, HOST, ADMIN]) {
      const who = await enter(v, false);
      expect(await listed(who, code)).toBe(true);
      expect((await who.get(`matches/${code}/state`)).statusCode).toBe(200);
      expect((await who.get(`matches/${code}`)).json<{ testRound?: boolean }>().testRound).toBe(
        true,
      );
    }
    const member = await enter(MEMBER, false);
    expect(await listed(member, code)).toBe(false);
    for (const url of [`matches/${code}`, `matches/${code}/state`, `matches/${code}/verify`]) {
      expect((await member.get(url)).statusCode).toBe(404);
    }
    expect((await member.send('POST', `matches/${code}/join`, {})).statusCode).toBe(404);
    // Anonymous: no session at all.
    const anon = await app().inject({ url: `${BASE}api/v1/matches/${code}/state` });
    expect(anon.statusCode).toBe(404);
  });

  it('marks it in the list and in my matches for a tester who joined', async () => {
    const tester = await enter(TESTER, false);
    expect((await tester.send('POST', `matches/${code}/join`, {})).statusCode).toBe(204);
    expect((await tester.get('matches')).body).toContain('"testRound":true');
  });

  it('keeps it out of the open rounds for the website', async () => {
    const r = await app().inject({
      url: `${BASE}api/public/open-rounds`,
      headers: { 'x-sbr-proxy-secret': SECRET },
    });
    expect(r.body).not.toContain(code);
  });
});

// Eight verified players, removed with the suite.
async function eightPlayers(): Promise<string[]> {
  const ids: string[] = [];
  for (let i = 0; i < 8; i += 1) {
    const r = await registerAccount(harness.pool, {
      email: `testround-${String(i)}@example.com`,
      displayName: `testround${String(i)}`,
      password: 'correct horse battery staple',
    });
    if (!r.ok) throw new Error('registration failed');
    made.push(r.id);
    await harness.pool.query('UPDATE sbr.accounts SET email_verified_at = now() WHERE id = $1', [
      r.id,
    ]);
    ids.push(r.id);
  }
  return ids;
}

// A classic round that asks to count, played to its end by `players` on a standalone
// development app over the same database. A test round is marked on its row before it starts,
// so the finish projection's own check is the one under test.
async function playClassic(local: App, players: readonly string[], testRound: boolean) {
  const host = await signIn(local.fastify, 'host');
  const res = await host.post('/api/v1/matches', {
    title: testRound ? 'Counts as test' : 'Counts for real',
    gameType: 'classic',
    prizes: ['fullCard'],
    drawMode: 'host',
    missedNumbers: { kind: 'noAutoMark' },
    maxPlayers: 20,
    countsForLeaderboard: true,
  });
  const { id, code } = res.json<{ id: string; code: string }>();
  if (testRound)
    await harness.pool.query('UPDATE sbr.matches SET test_round = true WHERE id = $1', [id]);
  const engine = local.match.engine;
  for (const p of players) await engine.join(id, p, true);
  await engine.start(id, 0);
  await engine.handle({ matchId: id, kind: 'start_match', dueAt: Date.now() });
  await playToEnd(engine, id);
  return code;
}

// How many rows of `table` the match with this code has.
const rowsOf = async (table: 'league_awards' | 'badges_awarded', code: string) =>
  (
    await harness.pool.query(
      `SELECT 1 FROM sbr.${table} t JOIN sbr.matches m ON m.id = t.match_id WHERE m.code = $1`,
      [code],
    )
  ).rowCount;

describe('a test round counts nowhere', () => {
  it('awards no league points, no badge and no profile entry when it ends', async () => {
    const players = await eightPlayers();
    const local = await buildOn(harness.pool, harness.container.getConnectionUri());
    try {
      const test = await playClassic(local, players, true);
      const real = await playClassic(local, players, false);
      // The control: the same round that is not a test round awards.
      expect(await rowsOf('league_awards', real)).toBeGreaterThan(0);
      expect(await rowsOf('league_awards', test)).toBe(0);
      expect(await rowsOf('badges_awarded', test)).toBe(0);
      // The profile lists the real match, not the test round.
      const profile = await (await enter(MEMBER, false)).get('players/testround0');
      expect(profile.body).toContain(real);
      expect(profile.body).not.toContain(test);
    } finally {
      await local.fastify.close();
    }
  });
});

describe('the admin deletes a test round', () => {
  it('hides it from everyone, audits it, and leaves a real round alone', async () => {
    const real = await create(await enter(HOST, false));
    const test = await create(await enter(HOST, true));
    const admin = await enter(ADMIN, false);
    const tester = await enter(TESTER, false);
    // A real round is out of reach, whatever the code.
    expect((await admin.send('DELETE', `admin/test-rounds/${real.code}`)).statusCode).toBe(404);
    const kept = await harness.pool.query<{ removed_at: Date | null }>(
      'SELECT removed_at FROM sbr.matches WHERE code = $1',
      [real.code],
    );
    expect(kept.rows[0]?.removed_at).toBeNull();
    // A tester may not delete.
    expect((await tester.send('DELETE', `admin/test-rounds/${test.code}`)).statusCode).toBe(403);
    expect((await admin.send('DELETE', `admin/test-rounds/${test.code}`)).statusCode).toBe(204);
    for (const who of [admin, tester]) {
      expect(await listed(who, test.code)).toBe(false);
      expect((await who.get(`matches/${test.code}/state`)).statusCode).toBe(404);
    }
    expect(await listed(admin, real.code)).toBe(true);
    expect((await admin.send('DELETE', `admin/test-rounds/${test.code}`)).statusCode).toBe(404);
    const trail = await harness.pool.query(
      `SELECT 1 FROM sbr.audit_log WHERE action = 'testRound.delete' AND target_id = $1`,
      [test.code],
    );
    expect(trail.rowCount).toBe(1);
    // The match's event log stays whole (append-only): the rows are still there.
    const events = await harness.pool.query('SELECT 1 FROM sbr.match_events WHERE match_id = $1', [
      test.id,
    ]);
    expect(events.rowCount).toBeGreaterThan(0);
  });

  it('deletes all test rounds at once and none of the real ones', async () => {
    const real = await create(await enter(HOST, false));
    await create(await enter(HOST, true));
    const admin = await enter(ADMIN, false);
    const r = await admin.send('DELETE', 'admin/test-rounds');
    expect(r.statusCode).toBe(200);
    expect(r.json<{ deleted: number }>().deleted).toBeGreaterThan(0);
    const left = await harness.pool.query(
      'SELECT 1 FROM sbr.matches WHERE test_round AND removed_at IS NULL',
    );
    expect(left.rowCount).toBe(0);
    expect(await listed(admin, real.code)).toBe(true);
  });
});

// One sign-in each for the switch's suites (the sign-in is rate-limited); the "Coming soon" state is
// the server's, so every session answer follows the latest sign-in's note.
let signedIn: Promise<Record<'host' | 'admin' | 'tester' | 'member', Entered>> | null = null;
const people = () =>
  (signedIn ??= (async () => ({
    host: await enter(HOST, false),
    admin: await enter(ADMIN, false),
    tester: await enter(TESTER, false),
    member: await enter(MEMBER, false),
  }))());
const withSwitch = (on: boolean) => ({ ...ROUND, testRound: on });

describe("the host's Test round switch on a public game (K139)", () => {
  it('off makes a real round that is listed for everyone', async () => {
    const { host, member } = await people();
    const real = await host.send('POST', 'matches', withSwitch(false));
    const { code } = real.json<{ code: string }>();
    expect(await flagOf(code)).toBe(false);
    expect(await listed(member, code)).toBe(true);
  });

  it('on makes a test round, hidden from members and from the website feed', async () => {
    const { host, member } = await people();
    const made = await host.send('POST', 'matches', { ...withSwitch(true), showOnWebsite: true });
    const { code } = made.json<{ code: string }>();
    expect(await flagOf(code)).toBe(true);
    expect((await host.get(`matches/${code}`)).json<{ testRound?: boolean }>().testRound).toBe(
      true,
    );
    expect(await listed(member, code)).toBe(false);
    // Whatever is stored, the feed for the website never lists it.
    await harness.pool.query('UPDATE sbr.matches SET show_on_website = true WHERE code = $1', [
      code,
    ]);
    const feed = await app().inject({
      url: `${BASE}api/public/open-rounds`,
      headers: { 'x-sbr-proxy-secret': SECRET },
    });
    expect(feed.body).not.toContain(code);
  });

  it('keeps the website toggle off on a test round', async () => {
    const { host } = await people();
    const { code } = (await host.send('POST', 'matches', withSwitch(true))).json<{
      code: string;
    }>();
    const r = await host.send('POST', `matches/${code}/website`, { show: true });
    expect(r.json<{ showOnWebsite: boolean }>().showOnWebsite).toBe(false);
  });
});

describe('who may set the switch (K139)', () => {
  it('lets an admin set it and refuses a tester without "May host" and a plain member', async () => {
    const { admin, tester, member } = await people();
    const made = await admin.send('POST', 'matches', withSwitch(true));
    expect(await flagOf(made.json<{ code: string }>().code)).toBe(true);
    for (const who of [tester, member]) {
      const r = await who.send('POST', 'matches', { ...withSwitch(true), title: 'Refused round' });
      expect(r.statusCode).toBe(403);
    }
    const rows = await harness.pool.query('SELECT 1 FROM sbr.matches WHERE title = $1', [
      'Refused round',
    ]);
    expect(rows.rowCount).toBe(0);
  });

  it('shows the switch to a host and an admin only, and the game is testers-only', async () => {
    const all = await people();
    await enter(HOST, true);
    for (const [who, expected] of [
      [all.host, true],
      [all.admin, true],
      [all.tester, false],
      [all.member, false],
    ] as const) {
      expect(await sessionOf(harness.built, who.cookie)).toMatchObject({
        testRounds: { testersOnly: true, maySetTestRound: expected },
      });
    }
  });
});

describe('after a restart (K139)', () => {
  it('is closed until a value is known, then follows the website', async () => {
    const { tester, member } = await people();
    // A fresh process: no sign-in noted, no feed read yet.
    const restarted = await buildOn(harness.pool, harness.container.getConnectionUri(), OVER_HTTP);
    try {
      const as = (cookie: string) =>
        restarted.fastify.inject({ url: `${BASE}api/v1/matches`, headers: { cookie } });
      expect((await as(member.cookie)).statusCode).toBe(403);
      expect((await as(tester.cookie)).statusCode).toBe(200);
      // The website's answer on the next sign-in opens it.
      await signInAs(restarted, { ...MEMBER, testersOnly: 'false' });
      expect((await as(member.cookie)).statusCode).toBe(200);
    } finally {
      await restarted.fastify.close();
    }
  });
});
