/**
 * @file   apps/server/src/auth/rateLimit.test.ts
 * @module server/auth
 * @brief  Bingo's live rules drive the kit's RateLimiter: a changed limit applies at once (03 §13).
 *
 * Responsibility: `addressKey` counts a client by its address as the kit says (an IPv6 one by its /64). `liveRule` with the Technical limits gives the kit's limiter a rule it reads on
 *                 every request; without them it is the default rule itself. The buckets'
 *                 refill, retry delay and pruning are the kit's and tested there
 *                 (seasonal-kit src/server/rateRule.test.ts).
 * Depends on:     vitest, @sbr/contracts (TECHNICAL_DEFAULTS), @seasonal/kit/server (RateLimiter), ./rateLimit
 * Spec:           docs/spec/03-security-architecture.md §13
 */
import { TECHNICAL_DEFAULTS } from '@sbr/contracts';
import { RateLimiter } from '@seasonal/kit/server';
import { describe, expect, it } from 'vitest';

import { addressKey, liveRule, openRouteLimit, RATE_RULES } from './rateLimit.js';

describe('addressKey', () => {
  it('counts an IPv4 address by itself and an IPv6 one by its /64', () => {
    expect(addressKey('203.0.113.7')).toBe('203.0.113.7');
    expect(addressKey('2001:db8:1:2:aaaa::1')).toBe(addressKey('2001:db8:1:2:bbbb::2'));
    expect(addressKey('2001:db8:1:2::1')).not.toBe(addressKey('2001:db8:1:3::1'));
    expect(addressKey('::ffff:203.0.113.7')).toBe('203.0.113.7');
  });

  it('gives text that is no address one shared key, also on the open routes', () => {
    expect(addressKey('not an address')).toBe(addressKey(''));
    expect(openRouteLimit().rateLimit.keyGenerator({ ip: '2001:db8:1:2::9' })).toBe(
      addressKey('2001:db8:1:2::1'),
    );
  });
});

describe('liveRule', () => {
  it('is read on every request, so a changed limit applies at once (piece 7)', () => {
    let limit = 1;
    const limits = () => ({ ...TODAY, loginIp: limit });
    const limiter = new RateLimiter(liveRule('loginIp', limits), () => 0);
    expect(limiter.take('a').allowed).toBe(true);
    expect(limiter.take('a').allowed).toBe(false);
    limit = 3;
    expect(limiter.take('b').allowed).toBe(true);
    expect(limiter.take('b').allowed).toBe(true);
  });

  it('is the default rule without the Technical settings, its window always the default', () => {
    expect(liveRule('loginIp')).toBe(RATE_RULES.loginIp);
    const rule = liveRule('register', () => ({ ...TODAY, register: 9 }));
    expect(typeof rule === 'function' ? rule() : rule).toEqual({
      limit: 9,
      windowMs: RATE_RULES.register.windowMs,
    });
  });
});

const TODAY = {
  loginAccountIp: TECHNICAL_DEFAULTS.loginAccountIp,
  loginIp: TECHNICAL_DEFAULTS.loginIp,
  register: TECHNICAL_DEFAULTS.register,
  api: TECHNICAL_DEFAULTS.api,
  guest: TECHNICAL_DEFAULTS.guest,
  resetIp: TECHNICAL_DEFAULTS.resetIp,
  resetAccount: TECHNICAL_DEFAULTS.resetAccount,
  twoFactor: TECHNICAL_DEFAULTS.twoFactor,
};
