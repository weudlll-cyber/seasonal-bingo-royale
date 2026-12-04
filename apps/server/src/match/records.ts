/**
 * @file   apps/server/src/match/records.ts
 * @module server/match
 * @brief  A `matches` row as the engine's MatchRecord (04 §3.3).
 *
 * Responsibility: the row type of sbr.matches and its mapping to MatchRecord: the frozen
 *                 ruleset document, the starter's settings (marking, missed numbers, draw
 *                 mode and interval, pause between rounds, start rule, quiet hours and time
 *                 zone) and the status. The seed never leaves the database here.
 * Depends on:     @sbr/application (types), @sbr/contracts (types), @sbr/domain (types)
 * Used by:        ./pgMatchStore; matchIdByCode also ../http/routes/*, matchRefByCode ../realtime/matchCodes
 * Spec:           docs/spec/04-database-design.md §3.3
 */
import type { DrawMode, MatchRecord, MatchStatus } from '@sbr/application';
import type { Ruleset } from '@sbr/contracts';
import type { GameType, MarkingMode } from '@sbr/domain';

import type { DbPool } from '../db/pool.js';

export interface MatchRow {
  id: string;
  code: string;
  title: string;
  game_type: GameType;
  ruleset_name: string;
  ruleset: Ruleset;
  status: MatchStatus;
  max_players: number;
  prizes: string[];
  counts_for_leaderboard: boolean;
  show_on_website: boolean;
  // Test rounds (0027, K139): set at creation; `removed_at` only on a test round.
  test_round: boolean;
  removed_at: Date | null;
  marking_mode: MarkingMode;
  draw_mode: DrawMode;
  missed_numbers: 'autoMarkAfter' | 'noAutoMark';
  auto_mark_delay_ms: number;
  draw_interval_ms: number;
  // NULL: the host starts the next royale round (D14).
  round_pause_ms: number | null;
  start_rule: 'host' | 'at' | 'whenFull';
  // The announced start time of an 'at' match and its automatic start (D16).
  start_at: Date | null;
  start_auto: boolean;
  created_by: string | null;
  // The end of a running countdown.
  starts_at: Date | null;
  // Asynchronous matches (0010): the time zone and quiet hours (both NULL without).
  timezone: string;
  quiet_start_hour: number | null;
  quiet_end_hour: number | null;
  // The end of an asynchronous lobby (0012, D31, D33); NULL for realtime matches.
  lobby_closes_at: Date | null;
}

export function recordFrom(row: MatchRow): MatchRecord {
  return {
    id: row.id,
    code: row.code,
    title: row.title,
    gameType: row.game_type,
    rulesetName: row.ruleset_name,
    ruleset: row.ruleset,
    status: row.status,
    maxPlayers: row.max_players,
    prizes: row.prizes,
    countsForLeaderboard: row.counts_for_leaderboard,
    showOnWebsite: row.show_on_website,
    testRound: row.test_round,
    settings: {
      markingMode: row.marking_mode,
      missedNumbers:
        row.missed_numbers === 'autoMarkAfter'
          ? { kind: 'autoMarkAfter', delayMs: row.auto_mark_delay_ms }
          : { kind: 'noAutoMark' },
      drawMode: row.draw_mode,
      drawIntervalMs: row.draw_interval_ms,
      roundPause:
        row.round_pause_ms === null ? { kind: 'host' } : { kind: 'wait', ms: row.round_pause_ms },
      startRule: startRuleOf(row),
      quietHours:
        row.quiet_start_hour === null || row.quiet_end_hour === null
          ? null
          : { startHour: row.quiet_start_hour, endHour: row.quiet_end_hour },
      timeZone: row.timezone,
    },
    createdBy: row.created_by,
    startsAt: row.starts_at === null ? null : row.starts_at.getTime(),
    lobbyClosesAt: row.lobby_closes_at === null ? null : row.lobby_closes_at.getTime(),
  };
}

function startRuleOf(row: MatchRow): MatchRecord['settings']['startRule'] {
  if (row.start_rule === 'at' && row.start_at !== null) {
    return { kind: 'at', at: row.start_at.getTime(), auto: row.start_auto };
  }
  return row.start_rule === 'whenFull' ? { kind: 'whenFull' } : { kind: 'host' };
}

// The match with this code as the caller may see it, or null. A test round is seen only with
// `mayTest` (a tester, host or admin), a removed one by no one: for everyone else it is an unknown
// match (K139). The default is the one that shows nothing extra.
export async function matchRefByCode(
  pool: DbPool,
  code: string,
  mayTest = false,
): Promise<{ readonly id: string; readonly testRound: boolean } | null> {
  const r = await pool.query<{ id: string; test_round: boolean }>(
    `SELECT id, test_round FROM sbr.matches
      WHERE code = $1 AND removed_at IS NULL AND ($2 OR NOT test_round)`,
    [code, mayTest],
  );
  const row = r.rows[0];
  return row === undefined ? null : { id: row.id, testRound: row.test_round };
}

// The id of that match (the routes).
export async function matchIdByCode(
  pool: DbPool,
  code: string,
  mayTest = false,
): Promise<string | null> {
  return (await matchRefByCode(pool, code, mayTest))?.id ?? null;
}
