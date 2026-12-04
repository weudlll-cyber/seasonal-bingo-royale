/**
 * @file   apps/server/src/http/testersGate.ts
 * @module server/http
 * @brief  "Coming soon": while the website says so, only those who may test use the game (K139).
 *
 * Responsibility: website mode only. While the website shows Bingo as "Coming soon"
 *                 (../website/testersOnlyState: the newer of the sign-in's header and the season
 *                 feed), every API request except the session answer, the sign-out and the guest
 *                 start is refused with 403 `TESTERS_ONLY` unless the session belongs to someone
 *                 who may test (the kit's `mayEnter`, ../auth/testers): a tester, a host or an
 *                 admin. A guest never passes. The page itself is served as always; the client
 *                 reads the verdict from the session answer and shows the kit's notice in place
 *                 of the game. The sockets ask the same question when they connect
 *                 (`socketMayEnter`). While the game is open the hook does nothing.
 * Depends on:     fastify, ../auth/testers, ../auth/sessions (types), ../website/testersOnlyState
 * Used by:        ./app, ./routes/auth (the session answer), ../realtime/gateway
 * Spec:           docs/concepts/kit-adoption.md §19; kit docs/HANDBOOK.md "Test rounds"
 */
import type { FastifyInstance } from 'fastify';

import { mayEnterGame, type TesterFacts } from '../auth/testers.js';
import type { TestersOnlyState } from '../website/testersOnlyState.js';

// What stays open to everyone: knowing who one is, signing out, starting as a guest (the client
// needs the first to show the notice; nothing of the game is behind the other two), the
// maintenance state of the page frame, and the public feeds for the website (`/api/public/`;
// the open-rounds feed never lists a test round).
const OPEN_PATHS = [
  '/api/v1/session',
  '/api/v1/auth/logout',
  '/api/v1/auth/guest',
  '/api/v1/maintenance',
];

export function registerTestersGate(fastify: FastifyInstance, state: TestersOnlyState): void {
  fastify.addHook('onRequest', async (request, reply) => {
    const path = request.url.split('?')[0] ?? '';
    if (!path.startsWith('/api/') || path.startsWith('/api/public/') || OPEN_PATHS.includes(path))
      return;
    if (mayEnterGame(request.session, await state.current())) return;
    // `request.session` is set by the session hook, registered before this one.
    return reply.status(403).send({ code: 'TESTERS_ONLY' });
  });
}

// The socket's version of the same question, asked once at connect.
export async function socketMayEnter(
  state: TestersOnlyState,
  session: TesterFacts | null,
): Promise<boolean> {
  return mayEnterGame(session, await state.current());
}
