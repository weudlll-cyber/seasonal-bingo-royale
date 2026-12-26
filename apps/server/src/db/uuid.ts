/**
 * @file   apps/server/src/db/uuid.ts
 * @module server/db
 * @brief  The pattern of a UUID text, for an id that arrives as text.
 *
 * Responsibility: one regular expression for "is this text a UUID": the guard before a lookup that
 *                 would fail on other text, and (as `.source`) the same test inside SQL.
 * Depends on:     nothing
 * Used by:        ../http/routes/leaderboards, ../match/projections
 * Spec:           docs/spec/04-database-design.md §3
 */
export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
