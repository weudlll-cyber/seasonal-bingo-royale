/**
 * @file   apps/server/test/socketKit.ts
 * @module server/test
 * @brief  A listening test server with a signed-in host and player, and game sockets to it.
 *
 * Responsibility: start the harness and listen on a free port; sign in the host and
 *                 player-1; open sockets on `/ws`, namespace `/play` (with or without a
 *                 session, from any origin), wait for the handshake, send intents with a
 *                 rising seq, open a match with host or timed draws; close every socket and
 *                 the harness at the end. `urlOf` and `connectTo` are the address of a listening
 *                 app's game namespace and one socket to it, for the tests that start their own.
 * Depends on:     socket.io-client, ../src/index (type), ./harness, ./session
 * Used by:        the integration tests in this folder (test helper)
 * Spec:           docs/spec/06-realtime-architecture.md §1–§4
 */
import {
  io as connect,
  type ManagerOptions,
  type Socket,
  type SocketOptions,
} from 'socket.io-client';

import type { App } from '../src/index.js';
import { startHarness, stopHarness, type Harness } from './harness.js';
import { classicBody, signIn, type Client } from './session.js';

// The game namespace of an app that listens (port 0 answered).
export function urlOf(app: App): string {
  const address = app.fastify.server.address();
  const port = typeof address === 'object' && address !== null ? address.port : 0;
  return `http://127.0.0.1:${String(port)}/play`;
}

interface Who {
  // No cookie header without a session.
  readonly cookie?: string | null;
  readonly origin?: string;
  readonly path?: string;
}

// One websocket to `url` (a game namespace): path `/ws` and a local origin unless named; it does not
// reconnect unless `more` says so (the manager's and the socket's own options).
export function connectTo(
  url: string,
  { cookie = null, origin = 'http://localhost:5390', path = '/ws' }: Who = {},
  more: Partial<ManagerOptions & SocketOptions> = {},
): Socket {
  return connect(url, {
    path,
    transports: ['websocket'],
    extraHeaders: { origin, ...(cookie === null ? {} : { cookie }) },
    reconnection: false,
    ...more,
  });
}

interface IntentAnswer {
  readonly ok: boolean;
  readonly code?: string;
  readonly data?: unknown;
}

export interface SocketKit {
  readonly harness: Harness;
  readonly host: Client;
  readonly player: Client;
  open(cookie: string | null, origin?: string): Socket;
  // 'ok', or the handshake's refusal (e.g. UNAUTHORIZED).
  connected(socket: Socket): Promise<string>;
  send(socket: Socket, t: string, data: unknown, seq?: number): Promise<IntentAnswer>;
  // The next intent seq, for a test that sends one seq twice.
  nextSeq(): number;
  createMatch(drawMode: 'auto' | 'host'): Promise<string>;
  close(): Promise<void>;
}

// `overrides`: settings for the server (e.g. lower socket caps).
export async function startSocketKit(overrides: Record<string, string> = {}): Promise<SocketKit> {
  const harness = await startHarness(overrides);
  await harness.built.fastify.listen({ host: '127.0.0.1', port: 0 });
  const url = urlOf(harness.built);
  const host = await signIn(harness.built.fastify, 'host');
  const player = await signIn(harness.built.fastify, 'player-1');
  const sockets: Socket[] = [];
  let seq = 0;
  const nextSeq = (): number => (seq += 1);
  return {
    harness,
    host,
    player,
    open: (cookie, origin) => {
      const s = connectTo(url, { cookie, ...(origin === undefined ? {} : { origin }) });
      sockets.push(s);
      return s;
    },
    connected: (s) =>
      new Promise<string>((resolve) => {
        s.on('connect', () => {
          resolve('ok');
        });
        s.on('connect_error', (e) => {
          resolve(e.message);
        });
      }),
    send: (s, t, data, at = nextSeq()) =>
      s.emitWithAck('intent', { t, seq: at, data }) as Promise<IntentAnswer>,
    nextSeq,
    createMatch: async (drawMode) => {
      const r = await host.post('/api/v1/matches', classicBody('ws', 10, { drawMode }));
      return r.json<{ code: string }>().code;
    },
    close: async () => {
      for (const s of sockets) s.disconnect();
      await stopHarness(harness);
    },
  };
}
