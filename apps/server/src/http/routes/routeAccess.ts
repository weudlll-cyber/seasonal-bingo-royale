/**
 * @file   apps/server/src/http/routes/routeAccess.ts
 * @module server/http
 * @brief  The checks a route makes before it acts: signed in, holds the permission, maintenance.
 *
 * Responsibility: requirePermission (401 SIGN_IN_REQUIRED, 403 FORBIDDEN, else the account id),
 *                 recentSecondStep (403 STEP_UP_REQUIRED unless the session passed its TOTP step
 *                 in the last 10 minutes, admin-area §7 row 10) and maintenanceExempt (the load
 *                 check's host), shared by the match and admin routes.
 * Depends on:     fastify (types)
 * Used by:        ./matches, ./matchHost, ./startPresets, ./admin*, ./adminTestRounds, ../../dev/demoMatch
 *                 (recentSecondStep: ./adminTechnical, ./adminAccounts)
 * Spec:           docs/spec/05-api-design.md §2.3; docs/spec/11-admin-panel.md §3.2
 */
import type { FastifyReply, FastifyRequest } from 'fastify';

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
