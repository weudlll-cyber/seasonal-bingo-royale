/**
 * @file   apps/server/src/auth/rateLimit.ts
 * @module server/auth
 * @brief  Bingo's application rate limits (03 §13, layer 2), for the kit's RateLimiter.
 *
 * Responsibility: the rules of each route class (limit per window, keyed by IP, account or both
 *                 at the caller) and the limit of the routes outside /api. The token buckets are
 *                 the kit's `RateLimiter` (@seasonal/kit/server): soft lockout,
 *                 a retry delay, idle keys forgotten, the clock injectable. `liveRule` gives it
 *                 a rule it reads on every request, so a limit changed in the admin area's
 *                 Technical section applies at once. The password sign-in's limits are the kit's
 *                 `FailureBrake` with the same live rules: `behindBrakes` reserves a place for
 *                 each key before the check and ends it as failed or passed (K46, K92). A
 *                 Redis-backed adapter is the scale-out step (02 §8).
 * Depends on:     @sbr/contracts (TECHNICAL_DEFAULTS), @seasonal/kit/server (rateLimitKey, types)
 * Used by:        ./sessionPlugin, ../config/technical, ../http/routes/adminTechnical,
 *                 ../http/routes/auth, ../http/routes/health, ../http/routes/passwordReset,
 *                 ../http/routes/twoFactor, ../http/routes/webClient,
 *                 ../http/routes/websiteSignIn
 * Spec:           docs/spec/03-security-architecture.md §13
 */
import { TECHNICAL_DEFAULTS as T } from '@sbr/contracts';
import {
  rateLimitKey,
  type Attempt,
  type FailureBrake,
  type RateRule,
  type RateRuleSource,
} from '@seasonal/kit/server';

// The windows of 03 §13, with the limits of the Technical section's defaults (@sbr/contracts);
// the admin area changes the limits (not the windows) at runtime (`liveRule`).
export const RATE_RULES = {
  loginAccountIp: { limit: T.loginAccountIp, windowMs: 15 * 60_000 },
  loginIp: { limit: T.loginIp, windowMs: 15 * 60_000 },
  register: { limit: T.register, windowMs: 60 * 60_000 },
  api: { limit: T.api, windowMs: 60_000 },
  // Per IP: API requests without a session (10 a second, under the proxy layer's 30, 03 §13),
  // and new guest sessions (audit S3).
  anonymous: { limit: 600, windowMs: 60_000 },
  guest: { limit: T.guest, windowMs: 60 * 60_000 },
  // Password reset requests per address and per e-mail; 2FA codes per pending session (D60).
  resetIp: { limit: T.resetIp, windowMs: 60 * 60_000 },
  resetAccount: { limit: T.resetAccount, windowMs: 60 * 60_000 },
  twoFactor: { limit: T.twoFactor, windowMs: 15 * 60_000 },
} as const satisfies Record<string, RateRule>;

// What a limit counts a client by: an IPv4 address itself, an IPv6 one by its /64 (the kit's
// `rateLimitKey`), so a client with many addresses in one network is one key. Text that is no
// address (none arrives from the socket) shares one key.
export const addressKey = (ip: string): string => rateLimitKey(ip) ?? 'no-address';

// The routes outside /api (health, the client's files, the website login hop) get the
// anonymous limit per address too, as @fastify/rate-limit route config (../http/app). A new
// object per route: the plugin keeps its per-route state on the config it is given.
export function openRouteLimit(): {
  rateLimit: { max: number; timeWindow: number; keyGenerator: (request: { ip: string }) => string };
} {
  return {
    rateLimit: {
      max: RATE_RULES.anonymous.limit,
      timeWindow: RATE_RULES.anonymous.windowMs,
      keyGenerator: (request) => addressKey(request.ip),
    },
  };
}

// The limits the Technical section changes, by rule (the window stays the default's).
export type LiveLimits = () => Readonly<Record<TechnicalRule, number>>;
export type TechnicalRule = Exclude<keyof typeof RATE_RULES, 'anonymous'>;

// A rule whose limit is read from the Technical settings on every request (the kit reads a
// function rule on every `take`); today's fixed rule without them. The settings keep every
// limit at 1 or more (@sbr/contracts technical), as the kit requires.
export function liveRule(name: TechnicalRule, limits?: LiveLimits): RateRuleSource {
  if (limits === undefined) return RATE_RULES[name];
  return () => ({ limit: limits()[name], windowMs: RATE_RULES[name].windowMs });
}

export type BrakeKey = readonly [FailureBrake, string];

// A place on every key's brake, or null when one is braked (those already taken are given back).
function reserved(keys: readonly BrakeKey[]): readonly Attempt[] | null {
  const taken: Attempt[] = [];
  for (const [brake, key] of keys) {
    const attempt = brake.reserve(key);
    if (attempt === null) {
      for (const earlier of taken) earlier.passed();
      return null;
    }
    taken.push(attempt);
  }
  return taken;
}

// One password check behind the brakes: false, and no check, when a key is braked. `judged(wrong)`
// is called as soon as the password has been judged: a wrong one becomes a failure on every key,
// a right one gives the places back. Waiting for the answer instead would hold the places until it
// has left, and correct sign-ins in a row would brake themselves.
export async function behindBrakes(
  keys: readonly BrakeKey[],
  check: (judged: (wrong: boolean) => void) => PromiseLike<unknown>,
): Promise<boolean> {
  const attempts = reserved(keys);
  if (attempts === null) return false;
  // Only an attempt's first ending counts (the kit's rule).
  const judged = (wrong: boolean): void => {
    for (const attempt of attempts) {
      if (wrong) attempt.failed();
      else attempt.passed();
    }
  };
  try {
    await check(judged);
  } finally {
    // A check that threw before judging ends here too.
    judged(false);
  }
  return true;
}
