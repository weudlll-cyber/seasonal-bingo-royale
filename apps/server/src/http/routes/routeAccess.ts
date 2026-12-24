/**
 * @file   apps/server/src/http/routes/routeAccess.ts
 * @module server/http
 * @brief  The checks a route makes before it acts: signed in, holds the permission, maintenance.
 *
 * Responsibility: requirePermission (401 SIGN_IN_REQUIRED, 403 FORBIDDEN, else the account id) and
 *                 maintenanceExempt (the load check's host), shared by the match and admin routes.
 * Depends on:     fastify (types)
 * Used by:        ./matches, ./matchHost, ./startPresets, ./admin*, ./adminTestRounds, ../../dev/demoMatch
 * Spec:           docs/spec/05-api-design.md §2.3; docs/spec/11-admin-panel.md §3.2
 */
import type { FastifyReply, FastifyRequest } from 'fastify';

// The operator's load-check host (role load_check, made only by the CLI) creates and starts
// its match also while maintenance is on (12 §5); every other account is refused.
export function maintenanceExempt(request: FastifyRequest): boolean {
  return request.session?.permissions.includes('match.loadcheck') === true;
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
