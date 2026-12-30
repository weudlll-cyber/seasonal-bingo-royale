/**
 * @file   apps/server/test/session.ts
 * @module server/test
 * @brief  A signed-in test client: dev quick sign-in, cookie and CSRF token on every call.
 *
 * Responsibility: sign in through POST /api/v1/dev/sign-in, read the CSRF token from GET
 *                 /api/v1/session, and send both with every request, as a browser does
 *                 (`clientFor` does the same for a session cookie another sign-in made, `cookieOf`
 *                 reads that cookie out of any answer); hostBody and classicBody are the request
 *                 that creates a match the host draws by hand (what differs is passed in), also
 *                 the engine's create input.
 * Depends on:     fastify (inject), node:crypto
 * Used by:        ./firstRound, ./socketKit, the integration tests in this folder
 * Spec:           docs/spec/03-security-architecture.md §3, §8
 */
import { createHash } from 'node:crypto';

import type { FastifyInstance, LightMyRequestResponse } from 'fastify';

export interface Client {
  readonly cookie: string;
  readonly csrf: string;
  post(url: string, body: unknown): Promise<LightMyRequestResponse>;
  put(url: string, body: unknown): Promise<LightMyRequestResponse>;
  get(url: string): Promise<LightMyRequestResponse>;
  delete(url: string, body: unknown): Promise<LightMyRequestResponse>;
}

// The body of POST /api/v1/matches for a match the host draws by hand, no automatic marking;
// `extra` adds or replaces fields (a prize list, a round pause, a start rule, a preset ...).
export function hostBody(
  gameType: 'classic' | 'royale',
  title: string,
  maxPlayers: number,
  extra: object = {},
) {
  return {
    title,
    gameType,
    drawMode: 'host' as const,
    missedNumbers: { kind: 'noAutoMark' as const },
    maxPlayers,
    ...extra,
  };
}

// The same for a classic match with its one prize, the full card.
export function classicBody(title: string, maxPlayers: number, extra: object = {}) {
  return hostBody('classic', title, maxPlayers, { prizes: ['fullCard'], ...extra });
}

// The session cookie an answer set, as `name=value` (a `__Secure-` name too); null if it set none.
export const cookieOf = (r: Pick<LightMyRequestResponse, 'cookies'>): string | null => {
  const c = r.cookies.find((x) => x.name.endsWith('sbr_session'));
  return c === undefined ? null : `${c.name}=${c.value}`;
};

// The session row behind a test client's cookie (the database keeps only the SHA-256).
export function sessionHash(client: Client): Buffer {
  const token = decodeURIComponent(client.cookie.split('=').slice(1).join('='));
  return createHash('sha256').update(token).digest();
}

// A test is a development tool: its new matches without a preset say so (the server lets an
// organizer create one only from a development tool, 2026-11-21). A test that wants the
// organizer's own request passes `devTools: undefined` (kept out of the JSON).
function asDevTool(url: string, body: unknown): object {
  const b = body as Record<string, unknown>;
  return url === '/api/v1/matches' && !('preset' in b) && !('devTools' in b)
    ? { ...b, devTools: true }
    : b;
}

// A client for a session cookie that is already signed in (a registration, a login): the CSRF
// token is read from GET /api/v1/session, and sent with the cookie on every call.
export async function clientFor(app: FastifyInstance, cookie: string): Promise<Client> {
  const s = await app.inject({ method: 'GET', url: '/api/v1/session', headers: { cookie } });
  const csrf = s.json<{ csrfToken: string }>().csrfToken;
  const headers = { cookie, 'x-csrf-token': csrf };
  return {
    cookie,
    csrf,
    post: (url, body) =>
      app.inject({ method: 'POST', url, payload: asDevTool(url, body), headers }),
    put: (url, body) => app.inject({ method: 'PUT', url, payload: body as object, headers }),
    get: (url) => app.inject({ method: 'GET', url, headers }),
    delete: (url, body) => app.inject({ method: 'DELETE', url, payload: body as object, headers }),
  };
}

export async function signIn(
  app: FastifyInstance,
  as: 'host' | 'admin' | 'owner' | 'player-1' | 'player-2' | 'player-3',
): Promise<Client> {
  const r = await app.inject({ method: 'POST', url: '/api/v1/dev/sign-in', payload: { as } });
  return clientFor(app, cookieOf(r) ?? '');
}
