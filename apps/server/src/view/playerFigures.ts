/**
 * @file   apps/server/src/view/playerFigures.ts
 * @module server/view
 * @brief  Each player's figure code in a match (kit K153), read with the names for the live views.
 *
 * Responsibility: the code a member joined with (`match_entries.figure`, from the website's
 *                 sign-in, migration 0028) when the kit's parseFigure accepts it; otherwise the
 *                 kit's random figure from a stable seed, as its code: a website member's subject,
 *                 which the kit accepts only as a canonical decimal id, so it is exactly
 *                 String(website user id), the seed the website draws with (website note of
 *                 2026-12-08: the same figure on both sides), a standalone account's id,
 *                 a bot's name, so a player's figure never changes from one look to the next. Only
 *                 the code leaves the server, never the seed. A deleted account has no figure.
 * Depends on:     @seasonal/kit (figureCode, parseFigure, randomFigure), ../db/pool
 *                 An account's figure outside a match (league and profile rows): the code of its
 *                 newest entry that has one, else the same random figure.
 * Used by:        ./liveViews, ../leaderboard/boards, ../leaderboard/profiles
 * Spec:           kit docs/HANDBOOK.md "The player figure"; docs/spec/07-integration-architecture.md §2.3
 */
import { figureCode, parseFigure, randomFigure } from '@seasonal/kit';

import type { DbPool } from '../db/pool.js';

// The figure of one player: their own valid code, else the random one of their seed.
export function figureOf(code: string | null, seed: string): string {
  return code !== null && parseFigure(code) !== undefined ? code : figureCode(randomFigure(seed));
}

// Two columns for the account aliased `a`: `figure`, the code of its newest entry that has one,
// and `figure_seed`, its random figure's seed (the website subject, else the account id).
export const ACCOUNT_FIGURE_COLUMNS = `
  (SELECT f.figure FROM sbr.match_entries f WHERE f.account_id = a.id AND f.figure IS NOT NULL
    ORDER BY f.joined_at DESC LIMIT 1) AS figure,
  COALESCE((SELECT i.subject FROM sbr.external_identities i WHERE i.account_id = a.id
             ORDER BY i.linked_at LIMIT 1), a.id::text) AS figure_seed`;

// Every player's figure code in one match, keyed by player id (deleted accounts left out).
export async function playerFigures(
  pool: DbPool,
  matchId: string,
): Promise<Record<string, string>> {
  const r = await pool.query<{ player_id: string; figure: string | null; seed: string }>(
    `SELECT e.player_id, e.figure, COALESCE(x.subject, a.id::text, e.player_id) AS seed
       FROM sbr.match_entries e
       LEFT JOIN sbr.accounts a ON a.id = e.account_id
       LEFT JOIN LATERAL (SELECT i.subject FROM sbr.external_identities i
                           WHERE i.account_id = a.id ORDER BY i.linked_at LIMIT 1) x ON true
      WHERE e.match_id = $1 AND (a.id IS NOT NULL OR e.is_bot)`,
    [matchId],
  );
  return Object.fromEntries(r.rows.map((row) => [row.player_id, figureOf(row.figure, row.seed)]));
}
