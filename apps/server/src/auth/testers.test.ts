/**
 * @file   apps/server/src/auth/testers.test.ts
 * @module server/auth
 * @brief  Who may test and who may enter a "Coming soon" game (K139).
 *
 * Responsibility: a tester, a host (`match.create`) and an admin (`admin.view`) may join a test
 *                 round; a plain member and a guest may not. While the game is "Coming soon" the
 *                 same three enter, nobody else; while it is open everybody enters.
 * Depends on:     vitest, ./testers
 * Spec:           kit docs/HANDBOOK.md "Test rounds"
 */
import { describe, expect, it } from 'vitest';

import { mayEnterGame, mayTest } from './testers.js';

const member = { permissions: ['match.join'], canTest: false };
const tester = { permissions: ['match.join'], canTest: true };
const host = { permissions: ['match.join', 'match.create'], canTest: false };
const admin = { permissions: ['match.join', 'admin.view'], canTest: false };

describe('who may test', () => {
  it('lets a tester, a host and an admin in, not a member, a guest or nobody', () => {
    expect([tester, host, admin].map(mayTest)).toEqual([true, true, true]);
    expect([member, null, undefined].map(mayTest)).toEqual([false, false, false]);
  });
});

describe('who enters', () => {
  it('lets everybody in while the game is open', () => {
    expect([member, tester, null].map((s) => mayEnterGame(s, false))).toEqual([true, true, true]);
  });

  it('lets only those who may test in while it is "Coming soon"', () => {
    expect([tester, host, admin].map((s) => mayEnterGame(s, true))).toEqual([true, true, true]);
    expect([member, null].map((s) => mayEnterGame(s, true))).toEqual([false, false]);
  });
});
