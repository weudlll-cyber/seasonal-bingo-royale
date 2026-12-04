/**
 * @file   apps/server/src/auth/testers.ts
 * @module server/auth
 * @brief  Who may test: the kit's test-round rules applied to a game session (K139).
 *
 * Responsibility: a session carries the permissions its roles give and the website's "May test"
 *                 (`canTest`). A website admin is `game_admin` (`admin.view`), a member who may
 *                 host is `organizer` (`match.create`); with `canTest` those are the kit's
 *                 identity facts (`roles`, `canHost`, `canTest`), and the kit decides:
 *                 `mayJoinTestRound` (a tester, host or admin sees and joins a test round) and
 *                 `mayEnter` (while the game is "Coming soon" only those three enter).
 * Depends on:     @seasonal/kit/server, ./sessions (types)
 * Used by:        ../http/*, ../realtime/intents, ../leaderboard
 * Spec:           docs/concepts/kit-adoption.md §19; kit docs/HANDBOOK.md "Test rounds"
 */
import { mayEnter, mayJoinTestRound } from '@seasonal/kit/server';

import type { Session } from './sessions.js';

export type TesterFacts = Pick<Session, 'permissions' | 'canTest'>;

const identityOf = (s: TesterFacts) => ({
  roles: s.permissions.includes('admin.view') ? ['admin'] : [],
  canHost: s.permissions.includes('match.create'),
  canTest: s.canTest,
});

// May mark a round as a test round when starting it: a host or an admin (K139). A tester who
// may not host cannot start a round at all.
export const maySetTestRound = (s: TesterFacts | null | undefined): boolean =>
  s !== null &&
  s !== undefined &&
  (s.permissions.includes('admin.view') || s.permissions.includes('match.create'));

// May see and join a test round. A guest or no session never.
export const mayTest = (s: TesterFacts | null | undefined): boolean =>
  s !== null && s !== undefined && mayJoinTestRound(identityOf(s));

// May enter the game now: everyone while it is open, only those who may test while it is "Coming
// soon" (`testersOnly`), a guest never then.
export const mayEnterGame = (s: TesterFacts | null | undefined, testersOnly: boolean): boolean =>
  mayEnter(s === null || s === undefined ? null : identityOf(s), testersOnly);
