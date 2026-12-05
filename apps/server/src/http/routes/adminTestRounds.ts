/**
 * @file   apps/server/src/http/routes/adminTestRounds.ts
 * @module server/http
 * @brief  The admin's delete of test rounds: one, or all of the game (K139).
 *
 * Responsibility: DELETE /api/v1/admin/test-rounds/:code and DELETE /api/v1/admin/test-rounds
 *                 (`match.abort`, as the admin's abort): a test round that is open is stopped as
 *                 the system does it, then marked removed; from then on it is an unknown match to
 *                 everyone and listed nowhere. The event log is append-only (04 §3.3), so the rows
 *                 stay and the match is hidden: `removed_at` is set. Both statements say
 *                 `WHERE test_round` (and the table's check allows `removed_at` on a test round
 *                 only), so a match that is not a test round cannot be reached, whatever the
 *                 code. Every deletion goes to the audit log (../../admin/audit).
 * Depends on:     fastify, @sbr/application (types), ../../admin/audit, ../../db/pool, ./matches
 * Used by:        ../gameRoutes
 * Spec:           kit docs/HANDBOOK.md "Test rounds"; docs/concepts/kit-adoption.md §19
 */
import type { MatchEngine } from '@sbr/application';
import type { FastifyInstance } from 'fastify';

import { recordAudit } from '../../admin/audit.js';
import type { DbPool } from '../../db/pool.js';
import { requirePermission } from './matches.js';

export interface AdminTestRoundDeps {
  readonly pool: DbPool;
  readonly engine: MatchEngine;
}

interface Doomed {
  readonly id: string;
  readonly code: string;
  readonly status: string;
}

// Stops the open ones, then hides the test rounds named (all when `code` is null). Only test
// rounds that are not yet removed are touched.
async function removeTestRounds(deps: AdminTestRoundDeps, code: string | null) {
  const found = await deps.pool.query<Doomed>(
    `SELECT id, code, status FROM sbr.matches
      WHERE test_round AND removed_at IS NULL AND ($1::text IS NULL OR code = $1)`,
    [code],
  );
  for (const m of found.rows) {
    if (m.status === 'lobby' || m.status === 'running')
      await deps.engine.abort(m.id, 'This test round was deleted', 'system');
  }
  await deps.pool.query(
    `UPDATE sbr.matches SET removed_at = now() WHERE test_round AND id = ANY($1::uuid[])`,
    [found.rows.map((m) => m.id)],
  );
  return found.rows.map((m) => m.code);
}

export function registerAdminTestRounds(app: FastifyInstance, deps: AdminTestRoundDeps): void {
  app.delete<{ Params: { code: string } }>(
    '/api/v1/admin/test-rounds/:code',
    async (request, reply) => {
      const actor = requirePermission(request, reply, 'match.abort');
      if (actor === null) return reply;
      const codes = await removeTestRounds(deps, request.params.code);
      if (codes.length === 0) return reply.status(404).send({ code: 'NOT_FOUND' });
      await audit(deps, {
        actor,
        requestId: request.id,
        action: 'testRound.delete',
        targetId: request.params.code,
        codes,
      });
      return reply.status(204).send();
    },
  );
  app.delete('/api/v1/admin/test-rounds', async (request, reply) => {
    const actor = requirePermission(request, reply, 'match.abort');
    if (actor === null) return reply;
    const codes = await removeTestRounds(deps, null);
    await audit(deps, {
      actor,
      requestId: request.id,
      action: 'testRound.deleteAll',
      targetId: 'all',
      codes,
    });
    return { deleted: codes.length };
  });
}

interface Deletion {
  readonly actor: string;
  readonly requestId: string;
  readonly action: 'testRound.delete' | 'testRound.deleteAll';
  readonly targetId: string;
  readonly codes: readonly string[];
}

function audit(deps: AdminTestRoundDeps, d: Deletion): Promise<void> {
  return recordAudit(deps.pool, {
    actorAccountId: d.actor,
    action: d.action,
    targetType: 'testRound',
    targetId: d.targetId,
    diff: { codes: d.codes },
    requestId: d.requestId,
  });
}
