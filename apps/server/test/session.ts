/**
 * @file   apps/server/test/session.ts
 * @module server/test
 * @brief  A signed-in test client: dev quick sign-in, cookie and CSRF token on every call.
 *
 * Responsibility: sign in through POST /api/v1/dev/sign-in, read the CSRF token from GET
 *                 /api/v1/session, and send both with every request, as a browser does; cookieOf
 *                 reads the session cookie out of any answer; classicBody is the request that
 *                 creates a host-draw classic match (what differs is passed in).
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
}

// The session cookie an answer set, as `name=value` (a `__Secure-` name too); null if it set none.
export const cookieOf = (r: Pick<LightMyRequestResponse, 'cookies'>): string | null => {
  const c = r.cookies.find((x) => x.name.endsWith('sbr_session'));
  return c === undefined ? null : `${c.name}=${c.value}`;
};

// The body of POST /api/v1/matches for a classic match, the host drawing, no automatic marking;
// `extra` adds or replaces fields.
export function classicBody(title: string, maxPlayers: number, extra: object = {}): object {
  return {
    title,
    gameType: 'classic',
    prizes: ['fullCard'],
    drawMode: 'host',
    missedNumbers: { kind: 'noAutoMark' },
    maxPlayers,
    ...extra,
  };
}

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

export async function signIn(
  app: FastifyInstance,
  as: 'host' | 'admin' | 'owner' | 'player-1' | 'player-2' | 'player-3',
): Promise<Client> {
  const r = await app.inject({ method: 'POST', url: '/api/v1/dev/sign-in', payload: { as } });
  const cookie = cookieOf(r) ?? '';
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
  };
}
