/**
 * @file   apps/server/src/http/createFastify.ts
 * @module server/http
 * @brief  The Fastify instance: logger, trusted proxies and the base path.
 *
 * Responsibility: Fastify with the logger (none in tests, pretty in development), the trusted
 *                 proxies (Caddy, 09 §1) and the base path: behind the website the app lives
 *                 under /games/bingo/ and the routes see the path without it.
 * Depends on:     fastify, ../config/env (types)
 * Used by:        ./app
 * Spec:           docs/spec/02-software-architecture.md §3, docs/spec/09-deployment-architecture.md §1
 */
import Fastify, { LogController, type FastifyInstance, type FastifyServerOptions } from 'fastify';

import type { Env } from '../config/env.js';

export function createFastify(env: Env): FastifyInstance {
  // Fastify builds the pino logger from this options object; passing a pre-made pino
  // instance would widen generics in a way exactOptionalPropertyTypes rejects.
  const loggerOptions: FastifyServerOptions['logger'] =
    env.NODE_ENV === 'test'
      ? false
      : {
          level: env.SBR_LOG_LEVEL,
          ...(env.SBR_DEV
            ? { transport: { target: 'pino-pretty', options: { singleLine: true } } }
            : {}),
        };
  const proxies = env.SBR_TRUSTED_PROXIES;
  return Fastify({
    logger: loggerOptions,
    // The request logging switch lives in the log controller (the option itself is deprecated).
    logController: new LogController({ disableRequestLogging: env.NODE_ENV === 'test' }),
    trustProxy: proxies.length > 0 ? proxies : false,
    rewriteUrl: (request) => withoutBase(request.url ?? '/', env.SBR_BASE_PATH),
  });
}

// "/games/bingo/api/v1/x" → "/api/v1/x" when the base path is "/games/bingo/".
function withoutBase(url: string, base: string): string {
  if (base === '/') return url;
  if (url === base.slice(0, -1)) return '/';
  return url.startsWith(base) ? url.slice(base.length - 1) : url;
}
