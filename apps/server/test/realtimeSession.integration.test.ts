/**
 * @file   apps/server/test/realtimeSession.integration.test.ts
 * @module server/test
 * @brief  A socket whose session ended is refused on every intent; no state recovery (findings 2, 3).
 *
 * Responsibility: against a listening server: a watcher whose session expired or was revoked is
 *                 answered UNAUTHORIZED on match.watch, match.follow and mark (not only on host
 *                 intents) and the socket closes, so it stops getting the match's frames; a
 *                 socket that lost its transport and reconnects is a new socket (`recovered`
 *                 false) that has to watch again, as Socket.IO's recovery would restore its rooms
 *                 and replay packets before the session is checked.
 * Depends on:     socket.io-client, ./harness, ./session, ./socketKit
 * Spec:           docs/spec/03-security-architecture.md §3; docs/spec/06-realtime-architecture.md §1, §2.3
 */
import { createHash } from 'node:crypto';

import { io as connect } from 'socket.io-client';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { SUITE_TIMEOUT_MS } from './harness.js';
import { signIn, type Client } from './session.js';
import { startSocketKit, type SocketKit } from './socketKit.js';

let kit: SocketKit;

beforeAll(async () => {
  kit = await startSocketKit();
}, SUITE_TIMEOUT_MS);
afterAll(async () => {
  await kit.close();
}, SUITE_TIMEOUT_MS);

function sessionHash(client: Client): Buffer {
  const token = decodeURIComponent(client.cookie.split('=').slice(1).join('='));
  return createHash('sha256').update(token).digest();
}

const INTENTS: readonly (readonly [string, (code: string) => unknown])[] = [
  ['match.watch', (code) => ({ code })],
  ['match.follow', (code) => ({ code, follow: null })],
  ['mark', (code) => ({ code, cardIndex: 0, cell: 0 })],
];

describe('every intent re-checks the session (finding 2, 2026-12-25)', () => {
  it.each(INTENTS)(
    'answers %s UNAUTHORIZED after the session ended, and closes',
    async (t, data) => {
      const code = await kit.createMatch('host');
      const player = await signIn(kit.harness.built.fastify, 'player-2');
      const s = kit.open(player.cookie);
      expect(await kit.connected(s)).toBe('ok');
      expect((await kit.send(s, 'match.watch', { code })).ok).toBe(true);
      const closed = new Promise<void>((resolve) => {
        s.on('disconnect', () => {
          resolve();
        });
      });
      await kit.harness.pool.query(
        `UPDATE sbr.sessions SET revoked_at = now() WHERE token_hash = $1`,
        [sessionHash(player)],
      );
      expect(await kit.send(s, t, data(code))).toEqual({ ok: false, code: 'UNAUTHORIZED' });
      await closed;
      expect(s.connected).toBe(false);
    },
  );
});

describe('no connection state recovery (finding 3, 2026-12-25)', () => {
  it('a reconnect is a new socket that has to watch again', async () => {
    const address = kit.harness.built.fastify.server.address();
    const port = typeof address === 'object' && address !== null ? address.port : 0;
    const code = await kit.createMatch('host');
    const player = await signIn(kit.harness.built.fastify, 'player-3');
    const s = connect(`http://127.0.0.1:${String(port)}/play`, {
      path: '/ws',
      transports: ['websocket'],
      extraHeaders: { origin: 'http://localhost:5390', cookie: player.cookie },
      reconnectionDelay: 50,
    });
    try {
      expect(await kit.connected(s)).toBe('ok');
      expect((await kit.send(s, 'match.watch', { code })).ok).toBe(true);
      // Socket.IO offers recovery only after an event reached the client: the host's change of
      // the draw mode sends the room its `match` frame.
      const heard = new Promise<void>((resolve) => {
        s.once('match', () => {
          resolve();
        });
      });
      const hostSocket = kit.open(kit.host.cookie);
      expect(await kit.connected(hostSocket)).toBe('ok');
      const mode = { code, mode: 'auto', intervalMs: 6_000 };
      expect((await kit.send(hostSocket, 'draw.setMode', mode)).ok).toBe(true);
      await heard;
      const again = new Promise<void>((resolve) => {
        s.once('disconnect', () => {
          s.once('connect', () => {
            resolve();
          });
        });
      });
      // The transport drops without a goodbye, as a lost network does.
      s.io.engine.close();
      await again;
      // Undefined when the server offers no recovery; true would mean restored rooms.
      expect(s.recovered).not.toBe(true);
    } finally {
      s.disconnect();
    }
  });
});
