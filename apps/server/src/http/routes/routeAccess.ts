/**
 * @file   apps/server/src/http/routes/routeAccess.ts
 * @module server/http
 * @brief  The checks a route makes before it acts: signed in, holds the permission, maintenance.
 *
 * Responsibility: requirePermission (401 SIGN_IN_REQUIRED, 403 FORBIDDEN, else the account id),
 *                 recentSecondStep (403 STEP_UP_REQUIRED unless the session passed its TOTP step
 *                 in the last 10 minutes, admin-area §7 row 10), maintenanceExempt (the load
 *                 check's host) and matchIdOf (the match a `:code` names as this caller may see it,
 *                 else 404), shared by the match and admin routes.
 * Depends on:     fastify (types), ../../auth/testers, ../../db/pool (types), ../../match/records
 * Used by:        ./matches, ./matchHost, ./startPresets, ./admin*, ./adminTestRounds, ../../dev/demoMatch
 *                 (recentSecondStep: ./adminTechnical, ./adminAccounts; matchIdOf: ./awaySummary)
 * Spec:           docs/spec/05-api-design.md §2.3; docs/spec/11-admin-panel.md §3.2
 */
import type { FastifyReply, FastifyRequest } from 'fastify';

import { mayTest } from '../../auth/testers.js';
import type { DbPool } from '../../db/pool.js';
import { matchIdByCode } from '../../match/records.js';

// The operator's load-check host (role load_check, made only by the CLI) creates and starts
// its match also while maintenance is on (12 §5); every other account is refused.
export function maintenanceExempt(request: FastifyRequest): boolean {
  return request.session?.permissions.includes('match.loadcheck') === true;
}

// How long a passed second step counts for a change (admin-area §7 row 10).
const STEP_UP_MS = 10 * 60_000;

// True when the session passed its second step recently; else the 403 answer is sent.
export function recentSecondStep(request: FastifyRequest, reply: FastifyReply): boolean {
  const at = request.session?.secondStepAt ?? null;
  if (at !== null && Date.now() - at < STEP_UP_MS) return true;
  void reply.status(403).send({ code: 'STEP_UP_REQUIRED' });
  return false;
}

// The id of the match the request's `:code` names, as this caller may see it (a test match only for
// a tester). With none, the 404 answer is sent and the result is null.
export async function matchIdOf(
  request: FastifyRequest<{ Params: { code: string } }>,
  reply: FastifyReply,
  pool: DbPool,
): Promise<string | null> {
  const id = await matchIdByCode(pool, request.params.code, mayTest(request.session));
  if (id === null) await reply.status(404).send({ code: 'NOT_FOUND' });
  return id;
}

export function requirePermission(
  request: FastifyRequest,
  reply: FastifyReply,
  permission: string,
): string | null {
  const s = request.session;
  if (s?.accountId == null) {
    void reply.status(401).send({ code: 'SIGN_IN_REQUIRED' });
    return null;
  }
  if (!s.permissions.includes(permission)) {
    void reply.status(403).send({ code: 'FORBIDDEN' });
    return null;
  }
  return s.accountId;
}
