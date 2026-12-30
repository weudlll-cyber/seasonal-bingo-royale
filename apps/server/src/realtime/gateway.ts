/**
 * @file   apps/server/src/realtime/gateway.ts
 * @module server/realtime
 * @brief  Socket.IO gateway: authenticated sockets, match rooms, events out, intents in (06).
 *
 * Responsibility: `/ws` (base path), namespace `/play`, WebSocket only (06 §1). The handshake
 *                 checks Origin once, at the Engine.IO handshake (`allowRequest`, audit-3 S4); the
 *                 namespace needs a live cookie session (06 §2), within the caps per address and
 *                 session (./socketLimits). A refused namespace connection tells the client one of
 *                 three codes (UNAUTHORIZED, TESTERS_ONLY, TOO_MANY_SOCKETS); any other fault is
 *                 UNAUTHORIZED to it and logged with its message; a malformed cookie counts as no
 *                 cookie.
 *                 Sockets join `session:<id>` and close when it ends (kit SessionEnds). Committed
 *                 events go out per step (./liveSteps): one `events` frame to room `match:<id>`
 *                 (public: no seed, no cards or draw order) and one `own` frame per socket; record
 *                 changes as `match`. `intent` goes to ./intents; a host intent on an ended session
 *                 is answered, then closed. Payloads max 16 KiB; no state recovery: a reconnect
 *                 watches again and resyncs over HTTP.
 * Depends on:     socket.io, ../auth/sessions, ../match/eventBus (types), ../view/liveViews
 *                 (types), ./intents, ./inOrder, ./liveSteps, ./matchRelease, ./seenLive (types),
 *                 @sbr/application, @seasonal/kit/server (SessionEnds), ../db/pool,
 *                 ../http/routes/matchViews, ../http/routes/metrics (types), ./matchCodes
 * Used by:        ../http/app, ./gatewayTypes (its shapes)
 * Spec:           docs/spec/06-realtime-architecture.md §1–§5, §8
 */
import type { IncomingMessage, Server as HttpServer } from 'node:http';

import proxyaddr from '@fastify/proxy-addr';

import { Server, type Namespace, type Socket } from 'socket.io';

import { findSession, type Session } from '../auth/sessions.js';
import { matchSummary } from '../http/routes/matchViews.js';
import { socketMayEnter } from '../http/testersGate.js';
import { inOrder } from './inOrder.js';
import { LiveSteps } from './liveSteps.js';
import { MatchCodes } from './matchCodes.js';
import { releaseIdleMatches } from './matchRelease.js';
import type { GatewayDeps, SocketData } from './gatewayTypes.js';
import { handleIntent, SESSION_ENDED, type Answer, type IntentContext } from './intents.js';

// What a frame may weigh, and how often the server pings a socket and waits for the answer.
const MAX_FRAME_BYTES = 16 * 1024;
const PING_MS = 20_000;

// The Socket.IO server, and the live steps (tests wait until a match's events went out).
export function attachGateway(
  server: HttpServer,
  deps: GatewayDeps,
): { readonly io: Server; readonly steps: LiveSteps } {
  // A match's code never changes: each is looked up once for all sockets (12 §5).
  const codes = new MatchCodes(deps.pool);
  const trust = proxyaddr.compile([...deps.trustedProxies]);
  const addressOf = (request: IncomingMessage): string => proxyaddr(request, trust);
  const io = new Server(server, {
    path: deps.path,
    // The Origin already at the Engine.IO handshake, before any upgrade (audit-3 S4).
    allowRequest: (request, answer) => {
      const origin = request.headers.origin;
      const ok = origin !== undefined && deps.allowedOrigins.includes(origin);
      if (!ok) deps.limits.refuse('origin', addressOf(request));
      answer(null, ok);
    },
    transports: ['websocket'],
    maxHttpBufferSize: MAX_FRAME_BYTES,
    pingInterval: PING_MS,
    pingTimeout: PING_MS,
    // No connection state recovery (2026-12-25): it restores rooms and replays packets before
    // the session middleware runs. A reconnect watches again and loads over HTTP (06 §1).
  });
  const play = io.of('/play');
  serveSockets(play, deps, codes, addressOf);
  // One step per burst of events: the room's frame once, then each socket's own.
  const steps = new LiveSteps({
    play,
    engine: deps.engine,
    views: deps.views,
    live: deps.live,
    seen: deps.seen,
  });
  if (deps.store !== undefined) {
    const stop = releaseIdleMatches({ ...deps, store: deps.store, play, steps });
    server.once('close', stop);
  }
  deps.bus.subscribe((matchId, events) => {
    steps.published(matchId, events);
  });
  deps.bus.onChanged((record) => {
    void deps.engine.runner.current(record.id).then((m) => {
      play.to(`match:${record.id}`).emit('match', matchSummary(m, null, deps.engine.clockFacts(m)));
    });
  });
  return { io, steps };
}

// The namespace's sockets: those of an ended session close (06 §2.3), the rest are admitted
// (./socketLimits) and served.
function serveSockets(
  play: Namespace,
  deps: GatewayDeps,
  codes: MatchCodes,
  addressOf: (request: IncomingMessage) => string,
): void {
  deps.sessionEnds.onEnd((ids) => {
    for (const id of ids) play.in(`session:${id}`).disconnectSockets(true);
  });
  play.use((socket, next) => {
    admit(socket, deps, addressOf(socket.request)).then(
      () => {
        next();
      },
      (error: unknown) => {
        next(new Error(handshakeCode(error, deps)));
      },
    );
  });
  play.on('connection', (socket) => {
    onConnection(socket, deps, codes);
  });
}

// The only reasons a handshake tells the client; anything else (a database fault, a bad
// cookie) is "UNAUTHORIZED" to the client and the original goes to the server's log.
const HANDSHAKE_CODES: ReadonlySet<string> = new Set([
  'UNAUTHORIZED',
  'TESTERS_ONLY',
  'TOO_MANY_SOCKETS',
]);

function handshakeCode(error: unknown, deps: GatewayDeps): string {
  const message = error instanceof Error ? error.message : String(error);
  if (HANDSHAKE_CODES.has(message)) return message;
  deps.warn?.(`socket handshake failed: ${message}`);
  return 'UNAUTHORIZED';
}

// A socket joins its session's room and takes intents one at a time, in arrival order
// (./inOrder).
function onConnection(socket: Socket, deps: GatewayDeps, codes: MatchCodes): void {
  const ctx: IntentContext = { socket, data: socket.data as SocketData, deps, codes };
  void socket.join(`session:${ctx.data.session.id}`);
  const handle = inOrder(async (envelope: unknown, ack?: (answer: unknown) => void) => {
    const answer = await handleIntent(ctx, envelope).catch((): Answer => ({
      ok: false,
      code: 'INTERNAL',
    }));
    ack?.(answer);
    // A session that ended since the connect (./intents): the answer goes out, then the
    // socket closes (06 §2.3).
    if (!answer.ok && answer.code === SESSION_ENDED) socket.disconnect(true);
  });
  socket.on('intent', (envelope: unknown, ack?: (answer: unknown) => void) => {
    void handle(envelope, ack);
  });
}

// A socket of a live session within the caps (./socketLimits); its count goes when it closes.
async function admit(socket: Socket, deps: GatewayDeps, address: string): Promise<void> {
  const session = await authenticate(socket, deps);
  // The load check's own accounts are not counted per address (./socketLimits).
  const perAddressExempt = session.permissions.includes('match.loadcheck');
  if (deps.limits.admit(address, session.id, perAddressExempt) !== null) {
    throw new Error('TOO_MANY_SOCKETS');
  }
  socket.once('disconnect', () => {
    deps.limits.release(address, session.id, perAddressExempt);
  });
  const data = { session, lastSeq: 0, rooms: new Set<string>(), live: new Map() };
  (socket.data as SocketData) = { ...data, address, perAddressExempt };
}

async function authenticate(socket: Socket, deps: GatewayDeps): Promise<Session> {
  const token = cookieValue(socket.handshake.headers.cookie, deps.cookieName);
  const session =
    token === null ? null : await findSession(deps.pool, token, deps.sessionLengths?.());
  if (session === null) throw new Error('UNAUTHORIZED');
  // "Coming soon": only those who may test connect (K139), as for the API (../http/testersGate).
  if (deps.testersOnly != null && !(await socketMayEnter(deps.testersOnly, session)))
    throw new Error('TESTERS_ONLY');
  return session;
}

function cookieValue(header: string | undefined, name: string): string | null {
  for (const part of (header ?? '').split(';')) {
    const [key, ...rest] = part.trim().split('=');
    if (key !== name) continue;
    try {
      return decodeURIComponent(rest.join('='));
    } catch {
      // A malformed escape counts as no cookie.
      return null;
    }
  }
  return null;
}
