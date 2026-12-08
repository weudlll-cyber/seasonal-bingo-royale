/**
 * @file   apps/server/test/playerFigures.integration.test.ts
 * @module server/test
 * @brief  The player figure (kit K153): the website's code at sign-in, kept with the player in a match.
 *
 * Responsibility: website mode. A member who signs in with a valid X-Acting-User-Figure keeps that
 *                 code with the session and, on joining, with the match entry; the match's view
 *                 gives every player a figure code: the member's own, and for a member without a
 *                 code (or with one the kit refuses) the kit's random figure of their website user
 *                 id, the same at every look; the seed itself is never sent. The public profile
 *                 carries the same code. Deleting the account
 *                 removes the code from the match entry.
 * Depends on:     vitest, @seasonal/kit, ../src/auth/accounts, ./harness, ./websiteHelpers
 * Spec:           kit docs/HANDBOOK.md "The player figure"; docs/spec/07-integration-architecture.md §2.3
 */
import { figureCode, randomFigure } from '@seasonal/kit';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { deleteAccount } from '../src/auth/accounts.js';
import { startHarness, stopHarness, SUITE_TIMEOUT_MS, type Harness } from './harness.js';
import { BASE, cookieOf, sessionOf, signInAs, WEBSITE, type Visitor } from './websiteHelpers.js';

let harness: Harness;

beforeAll(async () => {
  harness = await startHarness(WEBSITE);
}, SUITE_TIMEOUT_MS);
afterAll(async () => {
  await stopHarness(harness);
}, SUITE_TIMEOUT_MS);

// A code the website could send: any valid one (here the kit's random figure of a word).
const CODE = figureCode(randomFigure('a chosen figure'));
const HOST: Visitor = { id: '9101', name: 'Figure Host', canHost: 'true' };
const CHOSEN: Visitor = { id: '9102', name: 'Chosen', figure: CODE };
const NONE: Visitor = { id: '9103', name: 'Nofig' };
const BAD: Visitor = { id: '9104', name: 'Badfig', figure: 'not a code!' };

// Signs in through the proxy: the session's request headers and the account id.
async function enter(v: Visitor) {
  const r = await signInAs(harness.built, v);
  expect(r.statusCode).toBe(302);
  const cookie = cookieOf(r) ?? '';
  const s = await sessionOf(harness.built, cookie);
  return { headers: { cookie, 'x-csrf-token': s.csrfToken ?? '' }, id: s.account?.id ?? '' };
}

const post = (headers: Record<string, string>, url: string, payload: object) =>
  harness.built.fastify.inject({ method: 'POST', url: `${BASE}api/v1/${url}`, headers, payload });

describe('the player figure from the website (kit K153, 2026-12-08)', () => {
  it('keeps a valid code with the session and the match entry, and draws the others at random', async () => {
    const host = await enter(HOST);
    const created = await post(host.headers, 'matches', {
      title: 'Figures',
      gameType: 'royale',
      drawMode: 'host',
      missedNumbers: { kind: 'noAutoMark' },
      maxPlayers: 8,
      preset: 'royale-realtime',
    });
    const { code, id: matchId } = created.json<{ code: string; id: string }>();
    const players = await Promise.all([CHOSEN, NONE, BAD].map(enter));
    for (const p of players) {
      expect((await post(p.headers, `matches/${code}/join`, {})).statusCode).toBe(204);
    }
    const sessions = await harness.pool.query<{ account_id: string; figure: string | null }>(
      'SELECT account_id, figure FROM sbr.sessions WHERE account_id = ANY($1)',
      [players.map((p) => p.id)],
    );
    expect(sessions.rows.map((r) => r.figure).sort()).toEqual([CODE, null, null].sort());
    const state = await harness.built.fastify.inject({
      url: `${BASE}api/v1/matches/${code}/state`,
      headers: players[0]?.headers ?? {},
    });
    const listed = state.json<{ view: { players: { accountId: string; figure?: string }[] } }>()
      .view.players;
    const figureOf = (name: string) => listed.find((p) => p.accountId === name)?.figure;
    expect(figureOf('Chosen')).toBe(CODE);
    expect(figureOf('Nofig')).toBe(figureCode(randomFigure('9103')));
    expect(figureOf('Badfig')).toBe(figureCode(randomFigure('9104')));
    expect(state.body).not.toContain('"9103"');
    // The profile carries the same figure: the entry's code, else the random one.
    const profileFigure = async (name: string) =>
      (await harness.built.fastify.inject({ url: `${BASE}api/v1/players/${name}` })).json<{
        figure?: string;
      }>().figure;
    expect(await profileFigure('Chosen')).toBe(CODE);
    expect(await profileFigure('Nofig')).toBe(figureCode(randomFigure('9103')));
    // A deleted account leaves the match without its figure.
    await deleteAccount(harness.pool, players[0]?.id ?? '');
    const entry = await harness.pool.query<{ figure: string | null }>(
      `SELECT figure FROM sbr.match_entries WHERE match_id = $1 AND account_id IS NULL`,
      [matchId],
    );
    expect(entry.rows).toEqual([{ figure: null }]);
  });
});
