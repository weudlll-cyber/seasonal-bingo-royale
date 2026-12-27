/**
 * @file   apps/web/src/account/accountText.test.ts
 * @module web/account
 * @brief  The account forms' checks and messages: the spec's rules and plain answers.
 *
 * Responsibility: the register form refuses a display name outside 3–24 letters or digits,
 *                 a missing e-mail and a password under 12 characters before sending; every
 *                 server refusal (wrong login, name or e-mail in use, weak or common
 *                 password, too many tries, a wrong password or name when deleting, a second-step
 *                 code that did not match) and an unknown code read as sentences, never as a code.
 * Depends on:     ./accountText, ../shell/http
 * Spec:           docs/spec/03-security-architecture.md §2.1, §13; docs/spec/05-api-design.md §2.1
 */
import { describe, expect, it } from 'vitest';

import { LIMITS } from '@sbr/contracts';

import { ApiError } from '../shell/http.js';
import { accountError, GENERIC_ERROR, registerProblem } from './accountText.js';

const ok = { displayName: 'anna_k', email: 'anna@example.com', password: 'correct horse battery' };

describe('register checks', () => {
  it('accepts a valid form and names the first problem otherwise', () => {
    expect(registerProblem(ok, LIMITS)).toBeNull();
    expect(registerProblem({ ...ok, displayName: 'an' }, LIMITS)).toMatch(/3 to 24/);
    expect(registerProblem({ ...ok, displayName: 'anna k' }, LIMITS)).toMatch(/no spaces/);
    expect(registerProblem({ ...ok, email: 'anna' }, LIMITS)).toBe(
      'Please enter an e-mail address.',
    );
    expect(registerProblem({ ...ok, password: 'short' }, LIMITS)).toBe(
      'The password needs at least 12 characters.',
    );
  });
});

describe('server refusals in plain words', () => {
  it.each([
    [new ApiError(401, 'LOGIN_FAILED'), 'Wrong e-mail or password.'],
    [new ApiError(429, 'RATE_LIMITED'), 'Too many tries. Please wait a few minutes and try again.'],
    [new ApiError(401, 'PASSWORD_REQUIRED'), 'That is not your password.'],
    [new ApiError(401, 'NAME_REQUIRED'), 'That is not your name.'],
    [new ApiError(400, 'TWO_FACTOR_FAILED'), 'That did not match. Check the code and try again.'],
    [
      new ApiError(400, 'PASSWORD_WEAK', 'tooCommon'),
      'This password is too common. Please choose another.',
    ],
    [new ApiError(500, 'SOMETHING_NEW'), GENERIC_ERROR],
    [new Error('offline'), GENERIC_ERROR],
  ])('%s', (error, text) => {
    expect(accountError(error)).toBe(text);
  });

  it('keeps the generic sentence as it was', () => {
    expect(GENERIC_ERROR).toBe('Something went wrong — please try again.');
  });

  it('gives one answer for a name or e-mail in use', () => {
    expect(accountError(new ApiError(409, 'REGISTRATION_FAILED'))).toMatch(/cannot be used/);
  });
});
