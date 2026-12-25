/**
 * @file   apps/server/src/http/app.ts
 * @module server/http
 * @brief  Builds the Fastify instance of the server with every plugin and route wired.
 *
 * Responsibility: onto a fresh Fastify instance, under the base path and behind the trusted
 *                 proxies, wire logging, security headers, problem-details, health, metrics, the
 *                 built client (image) or placeholder page (development), sessions and sign-in
 *                 (local accounts, or in website mode the website's proxy headers, D37, and its
 *                 account feed, ../website/accountFeed, polled from main), the match engine and the
 *                 game's routes (./gameRoutes), with admin settings loaded and built-in presets
 *                 seeded at start; in website mode the "Coming soon" gate (./testersGate, K139).
 *                 First of all, refuse a seed key that does not open the stored
 *                 match secrets. The caller owns the lifecycle (listen, scheduler, close, pool).
 * Depends on:     fastify, ./createFastify, ./testersGate, ../website/testersOnlySetup,
 *                 @fastify/rate-limit, prom-client (indirectly), ../db/pool,
 *                 ../admin/presets, ../admin/presetFloor, ../admin/settings, @seasonal/kit/server (SessionEnds), ../auth/sessionPlugin,
 *                 ../website/accountFeed, ../config/env, ../config/features,
 *                 ../config/maintenance, ../config/seedKey, ../dev/devClock, ./plugins/problem,
 *                 ./plugins/securityHeaders, ./gameRoutes, ./signIn, ./routes/health,
 *                 ./routes/maintenance, ./routes/metrics, ./routes/placeholder,
 *                 ./routes/quicktest, ./routes/webClient, ../match/runtime, ../realtime/gateway
 * Used by:        ../main.ts, test/*, ../index
 * Spec:           docs/spec/02-software-architecture.md §3, docs/spec/05-api-design.md §1
 */
import rateLimit from '@fastify/rate-limit';
import {
  clientScreensOf,
  leagueConfigOf,
  leagueSettingsOf,
  screenSettingsOf,
} from '@sbr/contracts';
import { SessionEnds, sessionCookie } from '@seasonal/kit/server';
import type { FastifyInstance } from 'fastify';

import { raiseOldPresetSpeeds } from '../admin/presetFloor.js';
import { Presets } from '../admin/presets.js';
import { SettingsStore } from '../admin/settings.js';
import { SocketLimits } from '../realtime/socketLimits.js';
import { createFastify } from './createFastify.js';
import { registerGameRoutes } from './gameRoutes.js';
import { registerSignIn } from './signIn.js';
import { registerTestersGate } from './testersGate.js';
import { testersOnlyOf } from '../website/testersOnlySetup.js';
import type { TestersOnlyState } from '../website/testersOnlyState.js';
import type { AccountFeed } from '../website/accountFeed.js';
import type { Mailer } from '../auth/mailer.js';
import { registerSessions, SESSION_COOKIE } from '../auth/sessionPlugin.js';
import { matchRandomness } from '../config/devSeed.js';
import { allowedOrigins, type Env } from '../config/env.js';
import { liveSwitches, type Switches } from '../config/features.js';
import { liveTechnical, sessionLengthsOf, type LiveTechnical } from '../config/technical.js';
import { maintenanceFlag } from '../config/maintenance.js';
import { seedKeyFrom } from '../config/seedKey.js';
import type { DbPool } from '../db/pool.js';
import { DevClock } from '../dev/devClock.js';
import { createMatchRuntime, type MatchRuntime } from '../match/runtime.js';
import { attachGateway } from '../realtime/gateway.js';
import type { GatewayDeps } from '../realtime/gatewayTypes.js';
import { SeenLive } from '../realtime/seenLive.js';
import { liveViewsOn } from '../view/liveViews.js';
import { registerProblemDetails } from './plugins/problem.js';
import { registerSecurityHeaders } from './plugins/securityHeaders.js';
import { registerHealth } from './routes/health.js';
import { registerMaintenance } from './routes/maintenance.js';
import { createMetrics, registerMetrics, type MetricsHandle } from './routes/metrics.js';
import { registerPlaceholder } from './routes/placeholder.js';
import { registerQuickTest } from './routes/quicktest.js';
import { registerWebClient } from './routes/webClient.js';

interface AppDeps {
  readonly env: Env;
  readonly pool: DbPool;
  // Outgoing mail; tests pass their own, else ../auth/mailer from the SMTP settings.
  readonly mailer?: Mailer | null;
}

export interface App {
  readonly fastify: FastifyInstance;
  readonly metrics: MetricsHandle;
  // The live match engine; main starts its scheduler (tests start it when they need it).
  readonly match: MatchRuntime;
  // Website mode with the sync token: the account-changes feed; main starts its polls.
  readonly feed: AccountFeed | null;
  // Tests wait on the work, not on time: a match's events all sent as live steps, and the
  // steps players watched written as seen (../realtime/liveSteps, ../realtime/seenLive).
  readonly live: {
    readonly settled: (matchId: string) => Promise<void>;
    readonly seenNow: () => Promise<void>;
  };
}

// Per-route limits for the routes that ask for one (config.rateLimit: Verify, the load
// check's clean-up); the API-wide limit lives in the sessions (../auth/sessionPlugin).
async function registerRouteLimits(fastify: FastifyInstance): Promise<void> {
  await fastify.register(rateLimit, {
    global: false,
    errorResponseBuilder: () => ({ statusCode: 429, code: 'RATE_LIMITED', message: 'Too many' }),
  });
}

// The match runtime's clock and meters; the league's rules read when a match's points are
// awarded: the League settings, and confirmed e-mail addresses in website mode or with the
// e-mail switch on in a standalone install (D59).
const runtimeOptions = (
  env: Env,
  metrics: MetricsHandle,
  clock: DevClock | undefined,
  live: { readonly settings: SettingsStore; readonly switches: () => Switches },
) => ({
  clock,
  ...matchRandomness(env),
  onTapBatch: metrics.taps.batch,
  onAppend: metrics.taps.appended,
  league: () => ({
    config: leagueConfigOf(leagueSettingsOf(live.settings.get('leaderboard'))),
    needsVerifiedEmail: env.SBR_AUTH_MODE === 'website' || live.switches().emailVerification,
  }),
});

// The admin area's settings, read by the server at runtime (../admin/settings), the presets
// and the switches read from them.
async function loadSettings(pool: DbPool, env: Env) {
  const settings = new SettingsStore(pool);
  await settings.load();
  // The built-in presets, unless an earlier start seeded them (../admin/presets).
  const presets = new Presets(settings);
  await presets.seed();
  // Stored live presets below the shortest draw interval, raised once (../admin/presetFloor).
  await raiseOldPresetSpeeds(settings);
  // The screen values the session answer sends (admin-area §8 (i)), as they are now.
  const screens = () => clientScreensOf(screenSettingsOf(settings.get('screens')));
  return {
    settings,
    presets,
    screens,
    switches: liveSwitches(env, settings),
    // The Technical section's values, read on every use (../config/technical).
    technical: liveTechnical(env, settings),
  };
}

// The meters, health, the client (or the placeholder) and in development the "Test a match" page.
function registerBasics(fastify: FastifyInstance, deps: AppDeps, metrics: MetricsHandle): void {
  registerMetrics(fastify, metrics);
  registerHealth(fastify, deps.pool);
  registerClient(fastify, deps.env);
  if (deps.env.SBR_DEV) registerQuickTest(fastify);
}

// Ended sessions told to their listeners (the sockets); a listener that fails goes to the log.
const sessionEndsOf = (fastify: FastifyInstance): SessionEnds =>
  new SessionEnds((error) => {
    fastify.log.error({ err: error }, 'a listener of ended sessions failed');
  });

// The session cookie of this install (the kit's `sessionCookie`): plain in development.
const cookieOf = (env: Env) =>
  sessionCookie({ name: SESSION_COOKIE, secure: !env.SBR_DEV, basePath: env.SBR_BASE_PATH });

const headersOf = (env: Env) => ({
  devPage: env.SBR_WEB_DIR === undefined,
  mode: env.SBR_AUTH_MODE === 'website' ? ('website' as const) : ('standalone' as const),
  // Served over https (the public address says so): insecure requests are upgraded.
  secure: env.SBR_PUBLIC_URL?.startsWith('https:') === true,
});
const sessionOptions = (env: Env, technical: LiveTechnical) => ({
  technical,
  trustedProxies: env.SBR_TRUSTED_PROXIES,
});

// The match runtime with what it is built from: the seed key, the maintenance flag, the metrics,
// the development clock (time travel, WP-14; development builds only, fail closed, audit S1) and
// the admin area's settings, presets, screen values and switches (../admin/settings).
async function runtimeOf(deps: AppDeps) {
  const seedKey = seedKeyFrom(deps.env);
  const maintenance = maintenanceFlag(deps.env.SBR_DATA_DIR);
  const clock = deps.env.SBR_DEV ? new DevClock() : undefined;
  const metrics = createMetrics();
  const loaded = await loadSettings(deps.pool, deps.env);
  const options = runtimeOptions(deps.env, metrics, clock, loaded);
  const match = createMatchRuntime(deps.pool, seedKey, maintenance, options);
  // A wrong seed key stops the server before anything is built, not at the first match it
  // loads (the stored match secrets are sealed with it, 03 §9).
  await match.store.checkKey();
  return { seedKey, maintenance, clock, metrics, loaded, match };
}

export async function buildApp(deps: AppDeps): Promise<App> {
  const { seedKey, maintenance, clock, metrics, loaded, match } = await runtimeOf(deps);
  const isDev = deps.env.SBR_DEV;
  const fastify = createFastify(deps.env);
  // Without a built client the placeholder page shows, styled inline (./routes/placeholder).
  await registerSecurityHeaders(fastify, headersOf(deps.env));
  registerProblemDetails(fastify);
  await registerRouteLimits(fastify);
  registerBasics(fastify, deps, metrics);
  const cookie = cookieOf(deps.env);
  const sessionEnds = sessionEndsOf(fastify);
  await registerSessions(fastify, deps.pool, cookie, sessionOptions(deps.env, loaded.technical));
  // "Coming soon" (K139): website mode only; after the session hook, which it reads.
  const testersOnly = testersOnlyOf(deps.env);
  if (testersOnly !== null) {
    registerTestersGate(fastify, testersOnly);
    // The season feed is read once now, before players arrive; until a value is known the game is
    // closed to everyone but testers (a failed read stays closed).
    void testersOnly.current().catch(() => undefined);
  }
  // One replay per live match, for the state fetches and the live frames alike.
  const views = liveViewsOn(deps.pool, match.store);
  const accountDeleted = (id: string): void => {
    views.accountGone(id);
  };
  const feed = registerSignIn(fastify, {
    ...deps,
    cookie,
    sessionEnds,
    accountDeleted,
    testersOnly,
    ...loaded,
  });
  registerMaintenance(fastify, maintenance);
  registerGameRoutes(fastify, {
    ...deps,
    isDev,
    maintenance,
    seedKey,
    match,
    clock,
    live: metrics.live,
    views,
    sessionEnds,
    testersOnly,
    ...loaded,
  });
  const live = registerGateway(fastify, deps.env, metrics, {
    pool: deps.pool,
    engine: match.engine,
    bus: match.bus,
    cookieName: cookie.name,
    sessionEnds,
    views,
    store: match.store,
    technical: loaded.technical,
    testersOnly,
  });
  return { fastify, metrics, match, feed, live };
}

// The WebSocket gateway on the same server, closed with it; here the settings' part (origins,
// path, the meters, the socket caps, the trusted proxies).
function registerGateway(
  fastify: FastifyInstance,
  env: Env,
  metrics: MetricsHandle,
  deps: Pick<
    GatewayDeps,
    'pool' | 'engine' | 'bus' | 'cookieName' | 'sessionEnds' | 'views' | 'store'
  > & {
    readonly technical: LiveTechnical;
    readonly testersOnly: TestersOnlyState | null;
  },
): App['live'] {
  // The Technical section's caps (the environment their first default), read on every connect.
  const caps = () => {
    const t = deps.technical();
    return { perAddress: t.socketsPerAddress, perSession: t.socketsPerSession };
  };
  const limits = new SocketLimits(caps, (reason, address, log) => {
    metrics.socketsRefused.inc({ reason });
    if (log) fastify.log.warn({ reason, address }, 'game socket refused');
  });
  const warn = fastify.log.warn.bind(fastify.log);
  const seen = new SeenLive(deps.pool, warn);
  const { io, steps } = attachGateway(fastify.server, {
    ...deps,
    warn,
    sessionLengths: () => sessionLengthsOf(deps.technical()),
    allowedOrigins: allowedOrigins(env),
    path: `${env.SBR_BASE_PATH}ws`,
    taps: metrics.taps,
    live: metrics.live,
    limits,
    trustedProxies: env.SBR_TRUSTED_PROXIES,
    seen,
  });
  fastify.addHook('onClose', async () => {
    await io.close();
  });
  return { settled: (matchId) => steps.settled(matchId), seenNow: () => seen.flushAll() };
}

// The built client in the image; the placeholder page in development (Vite serves it).
function registerClient(fastify: FastifyInstance, env: Env): void {
  if (env.SBR_WEB_DIR === undefined) {
    registerPlaceholder(fastify, { dev: env.SBR_DEV, port: env.SBR_PORT });
  } else {
    registerWebClient(fastify, env.SBR_WEB_DIR);
  }
}
