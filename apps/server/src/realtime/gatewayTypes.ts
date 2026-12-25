/**
 * @file   apps/server/src/realtime/gatewayTypes.ts
 * @module server/realtime
 * @brief  The shapes the gateway, its intents and its live steps share (types only).
 *
 * Responsibility: what the gateway is given (GatewayDeps), what each socket carries (SocketData)
 *                 and what a socket got of one match (SocketLive), in one place so that ./gateway,
 *                 ./intents and ./liveSteps do not import each other for types.
 * Depends on:     ../auth/sessions, ../db/pool, ../match/eventBus, ../view/liveViews,
 *                 ../http/routes/metrics, ../website/testersOnlyState, ./seenLive, ./socketLimits,
 *                 @sbr/application, @seasonal/kit/server
 * Used by:        ./gateway, ./intents, ./liveSteps, ../http/app
 * Spec:           docs/spec/06-realtime-architecture.md §1–§5
 */
import type { MatchEngine } from '@sbr/application';
import type { SessionEnds } from '@seasonal/kit/server';

import type { Session, SessionLengths } from '../auth/sessions.js';
import type { DbPool } from '../db/pool.js';
import type { LiveMetrics, TapMetrics } from '../http/routes/metrics.js';
import type { LocalEventBus } from '../match/eventBus.js';
import type { LiveViews } from '../view/liveViews.js';
import type { TestersOnlyState } from '../website/testersOnlyState.js';
import type { SeenLive } from './seenLive.js';
import type { SocketLimits } from './socketLimits.js';

// What one socket got of one match: its timeline's length, the player it follows (D24).
export interface SocketLive {
  status: number;
  follow: string | null;
}

export interface GatewayDeps {
  readonly pool: DbPool;
  readonly engine: MatchEngine;
  readonly bus: LocalEventBus;
  readonly cookieName: string;
  readonly allowedOrigins: readonly string[];
  // "/ws" standalone, "/games/bingo/ws" behind the website (09 §1).
  readonly path: string;
  // Ended sessions (logout, account deletion, rotation): their sockets are closed.
  readonly sessionEnds: SessionEnds;
  // The tap breakdown and the live updates' cost (12 §5); none in tests that do not measure.
  readonly taps?: TapMetrics;
  readonly live?: LiveMetrics;
  // The server's one replay per live match, shared with the state fetches.
  readonly views: LiveViews;
  // The match store's per-match marks, let go with the rest when a match is released
  // (./matchRelease); none in tests that do not need it.
  readonly store?: { release(matchId: string): void };
  // Where a handshake fault other than the four codes is logged (./gateway); none in tests.
  readonly warn?: (message: string) => void;
  // Live steps an asynchronous match's players were sent count as seen (./seenLive, D54).
  readonly seen?: SeenLive;
  // The socket caps (./socketLimits) and the proxies whose X-Forwarded-For names the client
  // (the same list Fastify trusts, SBR_TRUSTED_PROXIES).
  readonly limits: SocketLimits;
  readonly trustedProxies: readonly string[];
  // The Technical section's session lengths, read when a socket's session is checked.
  readonly sessionLengths?: () => SessionLengths;
  // Website mode: "Coming soon" now; a socket of someone who may not test is refused (K139).
  readonly testersOnly?: TestersOnlyState | null | undefined;
}

export interface SocketData {
  session: Session;
  lastSeq: number;
  rooms: Set<string>;
  // Per watched match: what this socket got of the live frames (./liveSteps).
  live: Map<string, SocketLive>;
  // The client address it counts against, and whether it is counted per address (S4).
  address: string;
  perAddressExempt: boolean;
}
