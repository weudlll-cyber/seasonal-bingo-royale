/**
 * @file   apps/server/src/config/env.test.ts
 * @module server/config
 * @brief  Fail closed: production by default, development features only with SBR_DEV=1 on localhost.
 *
 * Responsibility: without NODE_ENV and SBR_DEV the settings say production and no
 *                 development features; SBR_DEV=1 is refused for a public address or a host
 *                 beyond this machine and accepted for localhost; the seed key is required
 *                 unless SBR_DEV=1 (NODE_ENV=test alone does not count);
 *                 the sign-in mode is local unless set, website mode needs its settings (D37);
 *                 empty mail settings (the installer's lines without mail) and a standalone
 *                 install's empty website lines count as unset (D60).
 * Depends on:     ./env, ./seedKey
 * Spec:           docs/spec/03-security-architecture.md §3; docs/spec/09-deployment-architecture.md §1
 */
import { describe, expect, it } from 'vitest';

import { loadEnv } from './env.js';
import { recoveryKeyFrom, seedKeyFrom } from './seedKey.js';

const DB = { DATABASE_URL: 'postgres://u:p@localhost:5432/db' };
// What the installer always writes besides the database: the address players use.
const SITE = { ...DB, SBR_PUBLIC_URL: 'https://bingo.example.org/' };

describe('the settings (audit S1)', () => {
  it('require the public address unless SBR_DEV=1 (audit 02-04)', () => {
    expect(() => loadEnv(DB)).toThrow(/SBR_PUBLIC_URL is required unless SBR_DEV=1/);
    expect(loadEnv({ ...DB, SBR_DEV: '1' }).SBR_PUBLIC_URL).toBeUndefined();
  });

  it('run as production without development features by default', () => {
    const env = loadEnv(SITE);
    expect([env.NODE_ENV, env.SBR_DEV]).toEqual(['production', false]);
    expect(() => seedKeyFrom(env)).toThrow(/SBR_SEED_KEY is required/);
    expect(() => recoveryKeyFrom(env)).toThrow(/SBR_RECOVERY_KEY is required/);
  });

  it('read the recovery key from the env file, apart from the seed key (K20)', () => {
    const key = '0123456789abcdef'.repeat(4);
    const env = loadEnv({ ...SITE, SBR_RECOVERY_KEY: key, SBR_SEED_KEY: 'cd'.repeat(32) });
    expect(recoveryKeyFrom(env).toString('hex')).toBe(key);
    expect(() => loadEnv({ ...SITE, SBR_RECOVERY_KEY: 'short' })).toThrow();
    const repeated = loadEnv({ ...SITE, SBR_RECOVERY_KEY: 'cd'.repeat(32) });
    expect(() => recoveryKeyFrom(repeated)).toThrow(/one byte repeated/);
  });

  it('refuse SBR_DEV=1 for a public address and accept it on localhost', () => {
    expect(() =>
      loadEnv({ ...DB, SBR_DEV: '1', SBR_PUBLIC_URL: 'https://bingo.example.org/' }),
    ).toThrow(/SBR_DEV=1 is refused for the public address bingo.example.org/);
    const local = loadEnv({ ...DB, SBR_DEV: '1', SBR_PUBLIC_URL: 'http://localhost:5390/' });
    expect(local.SBR_DEV).toBe(true);
    expect(seedKeyFrom(local)).toHaveLength(32);
    expect(recoveryKeyFrom(local)).toHaveLength(32);
    expect(recoveryKeyFrom(local).equals(seedKeyFrom(local))).toBe(false);
  });

  it('refuse SBR_DEV=1 beyond this machine; NODE_ENV=test alone has no fixed key (audit 01-21)', () => {
    const open = { ...DB, SBR_DEV: '1', SBR_HOST: '0.0.0.0' };
    expect(() => loadEnv(open)).toThrow(/SBR_DEV=1 is refused for SBR_HOST=0.0.0.0/);
    expect(loadEnv({ ...DB, SBR_DEV: '1', SBR_HOST: '::1' }).SBR_DEV).toBe(true);
    const test = loadEnv({ ...SITE, NODE_ENV: 'test' });
    expect(() => seedKeyFrom(test)).toThrow(/SBR_SEED_KEY is required/);
    expect(() => recoveryKeyFrom(test)).toThrow(/SBR_RECOVERY_KEY is required/);
  });
});

describe('the sign-in mode (D37)', () => {
  it('is local by default; website mode needs the public address, proxies and secret', () => {
    expect(loadEnv(SITE).SBR_AUTH_MODE).toBe('local');
    expect(() => loadEnv({ ...DB, SBR_AUTH_MODE: 'website' })).toThrow(/needs SBR_PUBLIC_URL/);
    const settings = {
      ...DB,
      SBR_AUTH_MODE: 'website',
      SBR_PUBLIC_URL: 'https://example.org/games/bingo/',
      SBR_TRUSTED_PROXIES: '172.18.0.0/16',
      SBR_WEBSITE_HEADER_ID: 'X-Site-User-Id',
    };
    expect(() => loadEnv(settings)).toThrow(/SBR_WEBSITE_PROXY_SECRET/);
    const site = loadEnv({ ...settings, SBR_WEBSITE_PROXY_SECRET: 'ab'.repeat(32) });
    expect(site.SBR_WEBSITE_HEADER_ID).toBe('x-site-user-id');
    expect(site.SBR_WEBSITE_HEADER_NAME).toBe('x-acting-user');
    expect(site.SBR_WEBSITE_LOGIN_PATH).toBe('/login?next=');
  });

  it("takes a standalone install's empty website lines as unset", () => {
    // ops/lib/config.sh writes every website line, empty where the install is standalone.
    const env = loadEnv({
      ...SITE,
      SBR_AUTH_MODE: 'local',
      SBR_WEBSITE_PROXY_SECRET: '',
      SBR_WEBSITE_LOGIN_PATH: '',
    });
    expect(env.SBR_WEBSITE_PROXY_SECRET).toBeUndefined();
    expect(env.SBR_WEBSITE_LOGIN_PATH).toBe('/login?next=');
  });

  it('takes the website login only as a path on the website (D43)', () => {
    const login = (path: string) => () => loadEnv({ ...SITE, SBR_WEBSITE_LOGIN_PATH: path });
    expect(login('/signin?return=')().SBR_WEBSITE_LOGIN_PATH).toBe('/signin?return=');
    for (const bad of ['https://evil.example/login?next=', '//evil.example/', '/\\evil', 'login'])
      expect(login(bad)).toThrow(/SBR_WEBSITE_LOGIN_PATH/);
  });
});

describe('the mail settings (D60)', () => {
  it('take empty lines as unset, as the installer writes them without mail', () => {
    const env = loadEnv({
      ...SITE,
      SBR_SMTP_HOST: '',
      SBR_SMTP_PORT: '',
      SBR_SMTP_USER: '',
      SBR_SMTP_PASSWORD: '',
      SBR_SMTP_FROM: '',
    });
    expect(env.SBR_SMTP_HOST).toBeUndefined();
    expect(env.SBR_SMTP_PORT).toBe(587);
    expect(env.SBR_SMTP_USER).toBeUndefined();
    expect(env.SBR_SMTP_PASSWORD).toBeUndefined();
    expect(env.SBR_SMTP_FROM).toBe('Seasonal Bingo Royale <bingo@localhost>');
  });
});
