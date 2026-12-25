/**
 * @file   apps/server/test/deployment.integration.test.ts
 * @module server/test
 * @brief  The production build: no development routes; health, client and WebSocket under a base path.
 *
 * Responsibility: a production app has none of the development features (every /dev/ route
 *                 the development build registers, taken from its route list: quick sign-in,
 *                 load-account clean-up, Test a match, demo league and match, time travel; fast
 *                 rules, bot fill, system abort: 404); an organizer signs in with a password and
 *                 names a published preset (403 PRESET_REQUIRED without; the development marker
 *                 is refused). Under /games/bingo/ the app answers /healthz, /readyz, index.html and
 *                 the WebSocket. With the maintenance flag file no match is created or started (503
 *                 with the reason), start-when-full is held until the flag goes (D22), a running
 *                 match plays on, and GET /maintenance tells every client.
 * Depends on:     socket.io-client, ./harness, ../src/auth/accounts, ../src/index,
 *                 ./registeredRoutes, ./session, fastify
 * Spec:           docs/spec/09-deployment-architecture.md §1, §4; docs/spec/08-devops-architecture.md §4;
 *                 docs/spec/01-game-design.md §7.6 (D22)
 */
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import type { LightMyRequestResponse } from 'fastify';
import { io as connect } from 'socket.io-client';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import type { App } from '../src/index.js';
import { registerAccount } from '../src/auth/accounts.js';
import { buildOn, startHarness, stopHarness, SUITE_TIMEOUT_MS, type Harness } from './harness.js';
import { registeredRoutes } from './registeredRoutes.js';
import { signIn } from './session.js';

let harness: Harness;

beforeAll(async () => {
  harness = await startHarness();
}, SUITE_TIMEOUT_MS);
afterAll(async () => {
  await stopHarness(harness);
}, SUITE_TIMEOUT_MS);

// The seed key comes from the harness (one key per database).
const PRODUCTION = {
  NODE_ENV: 'production',
  SBR_DEV: '0',
  // Required outside SBR_DEV (audit 02-04): the installer always writes it.
  SBR_PUBLIC_URL: 'https://site.example/',
};
const ORGANIZER = { email: 'organizer@example.com', password: 'correct horse battery staple' };

// Signs the organizer in with the password; the session cookie and CSRF token.
async function signInOrganizer(app: App): Promise<Record<string, string>> {
  await registerAccount(harness.pool, {
    ...ORGANIZER,
    displayName: 'organizer1',
    roles: ['organizer'],
  });
  const login = await app.fastify.inject({
    method: 'POST',
    url: '/api/v1/auth/login',
    payload: ORGANIZER,
  });
  const cookie = login.cookies.map((c) => `${c.name}=${c.value}`).join('; ');
  const session = await app.fastify.inject({
    method: 'GET',
    url: '/api/v1/session',
    headers: { cookie },
  });
  return { cookie, 'x-csrf-token': session.json<{ csrfToken: string }>().csrfToken };
}

describe('the production build (09 §1)', () => {
  it('has no development route', async () => {
    const prod = await buildOn(harness.pool, harness.container.getConnectionUri(), PRODUCTION);
    const call = (method: 'GET' | 'POST' | 'DELETE', url: string, payload?: object, headers = {}) =>
      prod.fastify.inject({ method, url, headers, ...(payload === undefined ? {} : { payload }) });
    const status = (r: LightMyRequestResponse) => r.statusCode;
    // Every /dev/ route the development build registers (the authz matrix's list) is a 404 here.
    const devRoutes = registeredRoutes(harness.built.fastify).filter((r) => r.includes('/dev/'));
    expect(devRoutes).toContain('POST /api/v1/dev/demo-match');
    for (const route of devRoutes) {
      const [method, url] = route.split(' ');
      const answer = await prod.fastify.inject({
        method: method as 'GET' | 'POST' | 'DELETE',
        url: (url ?? '').replace(/:\w+/g, 'x'),
        ...(method === 'GET' ? {} : { payload: {} }),
      });
      expect([route, status(answer)]).toEqual([route, 404]);
    }
    const headers = await signInOrganizer(prod);
    const match = {
      title: 'p',
      gameType: 'royale',
      drawMode: 'host',
      missedNumbers: { kind: 'noAutoMark' },
      maxPlayers: 8,
    };
    expect(
      status(await call('POST', '/api/v1/matches', { ...match, testProfile: 'fast' }, headers)),
    ).toBe(400);
    // An organizer names a published preset (2026-11-21); the development marker does not exist.
    const refused = await call('POST', '/api/v1/matches', match, headers);
    expect([status(refused), refused.json()]).toEqual([403, { code: 'PRESET_REQUIRED' }]);
    expect(
      status(await call('POST', '/api/v1/matches', { ...match, devTools: true }, headers)),
    ).toBe(400);
    const fromPreset = { ...match, drawMode: 'auto', preset: 'royale-realtime', speed: 'normal' };
    const created = await call('POST', '/api/v1/matches', fromPreset, headers);
    expect(status(created)).toBe(201);
    const { code } = created.json<{ code: string }>();
    expect(status(await call('POST', `/api/v1/matches/${code}/bots`, { upTo: 4 }, headers))).toBe(
      404,
    );
    const abort = { reason: 'test cleanup' };
    expect(
      status(await call('POST', `/api/v1/matches/${code}/dev-system-abort`, abort, headers)),
    ).toBe(404);
    expect(status(await call('POST', `/api/v1/matches/${code}/abort`, abort, headers))).toBe(200);
    await prod.fastify.close();
  }, 60_000);
});

describe('under a base path (website installs, 09 §1)', () => {
  it('answers health, the client and the WebSocket under /games/bingo/', async () => {
    const web = mkdtempSync(path.join(tmpdir(), 'sbr-web-'));
    writeFileSync(path.join(web, 'index.html'), '<!doctype html><title>bingo</title>');
    const app = await buildOn(harness.pool, harness.container.getConnectionUri(), {
      SBR_BASE_PATH: '/games/bingo/',
      SBR_WEB_DIR: web,
      SBR_DEV: '0',
      SBR_PUBLIC_URL: 'https://site.example/games/bingo/',
    });
    const get = (url: string) => app.fastify.inject({ method: 'GET', url });
    expect((await get('/games/bingo/healthz')).statusCode).toBe(200);
    expect((await get('/games/bingo/readyz')).statusCode).toBe(200);
    expect((await get('/games/bingo/')).body).toContain('<title>bingo</title>');
    expect((await get('/games/bingo/../../etc/passwd')).statusCode).toBe(404);
    // The CSP of 03 §7 in production: no inline styles, no <base>, fonts only from the game.
    const csp = String((await get('/games/bingo/')).headers['content-security-policy']);
    expect(csp).toContain("style-src 'self';");
    expect(csp).toContain("base-uri 'none'");
    expect(csp).toContain("font-src 'self'");
    expect(csp).not.toContain('https:');
    // /admin goes to the admin screen of the client, on the same base path.
    const admin = await get('/games/bingo/admin');
    expect([admin.statusCode, admin.headers.location]).toEqual([302, './#/admin']);
    // Routes outside /api are limited per address like anonymous API calls (03 §13).
    for (const url of ['/games/bingo/readyz', '/games/bingo/']) {
      let limited = 0;
      for (let i = 0; i < 601; i += 1) if ((await get(url)).statusCode === 429) limited += 1;
      expect(limited).toBeGreaterThan(0);
    }
    await app.fastify.listen({ host: '127.0.0.1', port: 0 });
    const address = app.fastify.server.address();
    const port = typeof address === 'object' && address !== null ? address.port : 0;
    // The handshake reaches the gateway (and refuses the missing session) only on the base path.
    const handshake = (socketPath: string) =>
      new Promise<string>((resolve) => {
        const s = connect(`http://127.0.0.1:${String(port)}/play`, {
          path: socketPath,
          transports: ['websocket'],
          extraHeaders: { origin: 'https://site.example' },
          reconnection: false,
          timeout: 3_000,
        });
        s.on('connect_error', (e) => {
          s.disconnect();
          resolve(e.message);
        });
      });
    expect(await handshake('/games/bingo/ws')).toBe('UNAUTHORIZED');
    expect(await handshake('/ws')).not.toBe('UNAUTHORIZED');
    await app.fastify.close();
    rmSync(web, { recursive: true, force: true });
  }, 60_000);
});

describe('maintenance (sbr maintenance on, 09 §4, D22)', () => {
  it('refuses a new match and a start, holds start-when-full, and releases it', async () => {
    const data = mkdtempSync(path.join(tmpdir(), 'sbr-data-'));
    const app = await buildOn(harness.pool, harness.container.getConnectionUri(), {
      SBR_DATA_DIR: data,
    });
    const host = await signIn(app.fastify, 'host');
    const match = {
      title: 'm',
      gameType: 'royale',
      drawMode: 'host',
      missedNumbers: { kind: 'noAutoMark' },
      maxPlayers: 8,
    };
    // Timed commands (the countdown's end, held starts) run, as on a real server.
    await app.match.startScheduler();
    const status = async () => (await app.fastify.inject('/api/v1/maintenance')).json<unknown>();
    const startsAt = async (c: string) =>
      (await host.get(`/api/v1/matches/${c}`)).json<{ startsAt: number | null }>().startsAt;
    expect(await status()).toEqual({ on: false, reason: null });
    const { code } = (await host.post('/api/v1/matches', match)).json<{ code: string }>();
    await host.post(`/api/v1/matches/${code}/bots`, { upTo: 4 });
    const whenFull = { ...match, maxPlayers: 4, startRule: { kind: 'whenFull' } };
    const full = (await host.post('/api/v1/matches', whenFull)).json<{ code: string }>().code;
    // A match already running when maintenance begins.
    const running = (await host.post('/api/v1/matches', match)).json<{ code: string }>().code;
    await host.post(`/api/v1/matches/${running}/bots`, { upTo: 4 });
    await host.post(`/api/v1/matches/${running}/start`, {});
    writeFileSync(path.join(data, 'maintenance'), 'Database upgrade');
    // The app looks at the file at most every 2 seconds.
    await expect.poll(status, { timeout: 3_000 }).toEqual({ on: true, reason: 'Database upgrade' });
    const refused = { code: 'MAINTENANCE', reason: 'Database upgrade' };
    expect((await host.post('/api/v1/matches', match)).json()).toEqual(refused);
    const start = await host.post(`/api/v1/matches/${code}/start`, {});
    expect([start.statusCode, start.json()]).toEqual([503, refused]);
    // The last place taken under maintenance: the start is held (D22). Bots only fill (owner
    // decision of 2026-12-06), so the last place is a player's.
    await host.post(`/api/v1/matches/${full}/bots`, { upTo: 3 });
    await host.post(`/api/v1/matches/${full}/join`, {});
    expect(await startsAt(full)).toBeNull();
    // The running match plays on: after its countdown the host still draws.
    await expect
      .poll(async () => (await host.post(`/api/v1/matches/${running}/draw-next`, {})).statusCode, {
        timeout: 15_000,
        interval: 500,
      })
      .toBe(200);
    expect(await startsAt(full)).toBeNull();
    // Maintenance off: the held start-when-full is checked again and its countdown begins.
    rmSync(path.join(data, 'maintenance'));
    await expect.poll(() => startsAt(full), { timeout: 10_000, interval: 250 }).not.toBeNull();
    for (const c of [code, full, running]) {
      await host.post(`/api/v1/matches/${c}/abort`, { reason: 'test cleanup' });
    }
    await app.match.scheduler.stop();
    await app.fastify.close();
    rmSync(data, { recursive: true, force: true });
  }, 60_000);
});
