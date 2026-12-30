/**
 * @file   apps/server/src/realtime/intents.ts
 * @module server/realtime
 * @brief  Client → server intents of the gateway with replay protection and limits (06 §4.1).
 *
 * Responsibility: every intent is `{ t, seq, data }`, acknowledged `{ ok, data }` or `{ ok: false,
 *                 code }`. `seq` must grow strictly per socket, else `REPLAYED`. Per-socket limits:
 *                 10 intents a second, marks 4, draw.next 2 (03 §13). `INTENT_TYPES`: match.watch /
 *                 match.unwatch (at most 3 rooms), match.follow (a watcher picks the player its
 *                 frames follow, D24), mark, draw.next, round.next (D14, D21), draw.setMode
 *                 (creator with match.manage, D8); other `t` answers UNKNOWN_INTENT. Every intent
 *                 re-reads the session (refreshSession): expired or revoked answers UNAUTHORIZED
 *                 (./gateway then closes the socket, so it leaves its rooms and gets no more
 *                 frames), a lost permission FORBIDDEN.
 * Depends on:     zod, socket.io (types), @sbr/application, @seasonal/kit/server (RateLimiter),
 *                 ../auth/sessions,
 *                 ./gateway (types), ./matchCodes (types)
 * Used by:        ./gateway
 * Spec:           docs/spec/06-realtime-architecture.md §2.3, §4.1, §8; docs/spec/03-security-architecture.md §3, §13
 */
import { MatchError, MatchNotFound } from '@sbr/application';
import { RateLimiter } from '@seasonal/kit/server';
import type { Socket } from 'socket.io';
import { z } from 'zod';

import { refreshSession } from '../auth/sessions.js';
import type { GatewayDeps, SocketData } from './gatewayTypes.js';
import { liveOf } from './liveSteps.js';
import { mayTest } from '../auth/testers.js';
import type { MatchCodes } from './matchCodes.js';

export interface IntentContext {
  readonly socket: Socket;
  readonly data: SocketData;
  readonly deps: GatewayDeps;
  // Match code → id, shared by the gateway's sockets (./matchCodes).
  readonly codes: MatchCodes;
}

export type Answer =
  { readonly ok: true; readonly data?: unknown } | { readonly ok: false; readonly code: string };

// The answer to an intent whose session has ended since the connect; the socket closes.
export const SESSION_ENDED = 'UNAUTHORIZED';

const envelope = z.object({
  t: z.string(),
  seq: z.number().int().nonnegative(),
  data: z.unknown(),
});
const codeData = z.object({ code: z.string().min(1).max(16) });
const markData = codeData.extend({
  cardIndex: z.number().int().min(0).max(3),
  cell: z.number().int().min(0).max(24),
});
// A watcher follows one player still in, or the top again with null (D24).
const followData = codeData.extend({ follow: z.string().min(1).max(64).nullable() });
const modeData = codeData.extend({
  mode: z.enum(['auto', 'host']),
  intervalMs: z.number().int().min(1).max(3_600_000).optional(),
});

// Every intent the gateway takes; the authorization matrix test covers each of them.
export const INTENT_TYPES = [
  'match.watch',
  'match.unwatch',
  'match.follow',
  'mark',
  'draw.next',
  'round.next',
  'draw.setMode',
] as const;
type IntentType = (typeof INTENT_TYPES)[number];
const isIntentType = (t: string): t is IntentType =>
  (INTENT_TYPES as readonly string[]).includes(t);

const MAX_ROOMS = 3;
// What one socket may send per second: all intents together, taps, and host draws.
const INTENT_WINDOW_MS = 1_000;
const INTENTS_PER_WINDOW = 10;
const MARKS_PER_WINDOW = 4;
const DRAWS_PER_WINDOW = 2;
const limits = new WeakMap<Socket, { all: RateLimiter; mark: RateLimiter; draw: RateLimiter }>();

function limiterFor(socket: Socket) {
  let l = limits.get(socket);
  if (l === undefined) {
    l = {
      all: new RateLimiter({ limit: INTENTS_PER_WINDOW, windowMs: INTENT_WINDOW_MS }),
      mark: new RateLimiter({ limit: MARKS_PER_WINDOW, windowMs: INTENT_WINDOW_MS }),
      draw: new RateLimiter({ limit: DRAWS_PER_WINDOW, windowMs: INTENT_WINDOW_MS }),
    };
    limits.set(socket, l);
  }
  return l;
}

// 10 intents a second per socket; marks and host draws also have their own limit.
function withinLimits(socket: Socket, t: string): boolean {
  const l = limiterFor(socket);
  const special = t === 'mark' ? l.mark : t === 'draw.next' ? l.draw : null;
  return l.all.take('x').allowed && (special === null || special.take('x').allowed);
}

export async function handleIntent(ctx: IntentContext, raw: unknown): Promise<Answer> {
  const parsed = envelope.safeParse(raw);
  if (!parsed.success) return { ok: false, code: 'VALIDATION_FAILED' };
  const { t, seq, data } = parsed.data;
  if (seq <= ctx.data.lastSeq) return { ok: false, code: 'REPLAYED' };
  ctx.data.lastSeq = seq;
  if (!withinLimits(ctx.socket, t)) return { ok: false, code: 'RATE_LIMITED' };
  if (!isIntentType(t)) return { ok: false, code: 'UNKNOWN_INTENT' };
  try {
    return await dispatch(ctx, t, data);
  } catch (error) {
    if (error instanceof MatchNotFound) return { ok: false, code: 'NOT_FOUND' };
    if (error instanceof MatchError) return { ok: false, code: error.code };
    if (error instanceof z.ZodError) return { ok: false, code: 'VALIDATION_FAILED' };
    throw error;
  }
}

// Every intent re-reads the session first (03 §3): one that expired or was revoked since the
// connect answers UNAUTHORIZED (the gateway then closes the socket, which leaves its rooms);
// a lost role or permission counts at once.
async function renewSession(ctx: IntentContext): Promise<void> {
  const session = await refreshSession(
    ctx.deps.pool,
    ctx.data.session.id,
    ctx.deps.sessionLengths?.(),
  );
  if (session === null) throw new MatchError(SESSION_ENDED);
  ctx.data.session = session;
}

async function dispatch(ctx: IntentContext, t: IntentType, data: unknown): Promise<Answer> {
  await renewSession(ctx);
  switch (t) {
    case 'match.watch':
      return watch(ctx, codeData.parse(data).code);
    case 'match.unwatch': {
      const id = await matchId(ctx, codeData.parse(data).code);
      await ctx.socket.leave(`match:${id}`);
      ctx.data.rooms.delete(id);
      ctx.data.live.delete(id);
      return { ok: true };
    }
    case 'match.follow':
      return follow(ctx, followData.parse(data));
    case 'mark':
      return mark(ctx, markData.parse(data));
    case 'draw.next': {
      const id = await hostedMatch(ctx, codeData.parse(data).code);
      await ctx.deps.engine.drawNext(id);
      return { ok: true };
    }
    case 'round.next': {
      const id = await hostedMatch(ctx, codeData.parse(data).code);
      await ctx.deps.engine.startNextRound(id);
      return { ok: true };
    }
    case 'draw.setMode': {
      const body = modeData.parse(data);
      const id = await hostedMatch(ctx, body.code);
      const record = await ctx.deps.engine.setDrawControl(id, body.mode, body.intervalMs);
      return { ok: true, data: { settings: record.settings } };
    }
  }
}

async function matchId(ctx: IntentContext, code: string): Promise<string> {
  // A test round is a match like any other only for a tester, host or admin (K139).
  const id = await ctx.codes.idOf(code, mayTest(ctx.data.session));
  if (id === null) throw new MatchNotFound(code);
  return id;
}

function allowed(ctx: IntentContext, permission: string): void {
  if (!ctx.data.session.permissions.includes(permission)) throw new MatchError('FORBIDDEN');
}

async function watch(ctx: IntentContext, code: string): Promise<Answer> {
  allowed(ctx, 'match.watch');
  const id = await matchId(ctx, code);
  if (!ctx.data.rooms.has(id) && ctx.data.rooms.size >= MAX_ROOMS)
    return { ok: false, code: 'TOO_MANY_ROOMS' };
  await ctx.socket.join(`match:${id}`);
  ctx.data.rooms.add(id);
  // A fresh start for the live frames: the screen loads the whole view next (06 §8).
  ctx.data.live.set(id, { status: 0, follow: null });
  const m = await ctx.deps.engine.runner.current(id);
  return { ok: true, data: { seq: m.seq } };
}

// The player a watching screen follows comes with its next frames (D24); only in a match the
// socket watches.
async function follow(ctx: IntentContext, body: z.infer<typeof followData>): Promise<Answer> {
  allowed(ctx, 'match.watch');
  const id = await matchId(ctx, body.code);
  if (!ctx.data.rooms.has(id)) return { ok: false, code: 'NOT_WATCHING' };
  liveOf(ctx.data, id).follow = body.follow;
  return { ok: true };
}

async function mark(ctx: IntentContext, body: z.infer<typeof markData>): Promise<Answer> {
  allowed(ctx, 'match.join');
  const accountId = ctx.data.session.accountId;
  if (accountId === null) return { ok: false, code: 'FORBIDDEN' };
  const started = Date.now();
  const id = await matchId(ctx, body.code);
  // The tap breakdown (12 §5): the lookup before the engine, then the whole tap.
  ctx.deps.taps?.lookup(Date.now() - started);
  const ok = await ctx.deps.engine.mark(id, accountId, body.cardIndex, body.cell);
  ctx.deps.taps?.handled(Date.now() - started);
  return ok ? { ok: true } : { ok: false, code: 'MARK_REJECTED' };
}

// The match a host intent acts on: the session was renewed with the intent (renewSession).
async function hostedMatch(ctx: IntentContext, code: string): Promise<string> {
  allowed(ctx, 'match.manage');
  const id = await matchId(ctx, code);
  const m = await ctx.deps.engine.runner.current(id);
  if (m.record.createdBy !== ctx.data.session.accountId) throw new MatchError('NOT_YOUR_MATCH');
  return id;
}
