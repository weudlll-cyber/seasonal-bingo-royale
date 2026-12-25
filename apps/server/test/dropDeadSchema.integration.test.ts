/**
 * @file   apps/server/test/dropDeadSchema.integration.test.ts
 * @module server/test
 * @brief  Migration 0029: the dead schema goes, with rows in those places and without losing an account.
 *
 * Responsibility: on a throwaway database migrated to 0028 and filled with a match carrying a
 *                 visibility and an abort reason, entries in the states 'left' and 'kicked', an
 *                 account holding `moderator` and the roles `security_admin` unheld, 0029 runs:
 *                 the two match columns are gone, the entries are 'eliminated' and only the two
 *                 live states are accepted, the unheld role is gone, the held role and every
 *                 account stay.
 * Depends on:     vitest, node:fs, @testcontainers/postgresql, ../src/db/pool, ./harness
 * Spec:           docs/spec/04-database-design.md §3.1, §3.3
 */
import { readdirSync, readFileSync } from 'node:fs';

import { PostgreSqlContainer, type StartedPostgreSqlContainer } from '@testcontainers/postgresql';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { createPool, type DbPool } from '../src/db/pool.js';
import { SUITE_TIMEOUT_MS } from './harness.js';

const DIR = new URL('../src/db/migrations/', import.meta.url);
const LAST = '0029_drop_dead_schema.sql';
let container: StartedPostgreSqlContainer;
let pool: DbPool;

const sql = (name: string): string => readFileSync(new URL(name, DIR), 'utf8');
const columns = async (table: string): Promise<string[]> =>
  (
    await pool.query<{ column_name: string }>(
      `SELECT column_name FROM information_schema.columns WHERE table_schema = 'sbr' AND table_name = $1`,
      [table],
    )
  ).rows.map((r) => r.column_name);

beforeAll(async () => {
  container = await new PostgreSqlContainer('postgres:17-alpine').start();
  pool = createPool(container.getConnectionUri());
  await pool.query('CREATE SCHEMA IF NOT EXISTS sbr');
  const earlier = readdirSync(DIR)
    .filter((n) => n.endsWith('.sql') && n < LAST)
    .sort();
  for (const name of earlier) await pool.query(sql(name));
  await fill();
}, SUITE_TIMEOUT_MS);

afterAll(async () => {
  await pool.end();
  await container.stop();
}, SUITE_TIMEOUT_MS);

// A match with the soon-dead columns set, two entries in retired states, an account holding
// `moderator`; two other accounts.
async function fill(): Promise<void> {
  await pool.query(
    `INSERT INTO sbr.accounts (id, display_name, display_name_key) VALUES
       ('00000000-0000-4000-8000-000000000001', 'Holder', 'holder'),
       ('00000000-0000-4000-8000-000000000002', 'Left', 'left'),
       ('00000000-0000-4000-8000-000000000003', 'Kicked', 'kicked')`,
  );
  await pool.query(
    `INSERT INTO sbr.role_assignments (account_id, role_id)
     VALUES ('00000000-0000-4000-8000-000000000001', 'moderator')`,
  );
  await pool.query(
    `INSERT INTO sbr.matches (id, code, title, game_type, ruleset_name, ruleset, max_players,
       seed_commitment, seed_enc, counts_for_leaderboard, draw_interval_ms, visibility, aborted_reason)
     VALUES ('00000000-0000-4000-8000-0000000000aa', 'DEAD01', 't', 'royale', 'r', '{}', 10,
       '\\x00', '\\x00', false, 1000, 'invite', 'old reason')`,
  );
  await pool.query(
    `INSERT INTO sbr.match_entries (match_id, player_id, account_id, state) VALUES
       ('00000000-0000-4000-8000-0000000000aa', 'p-left', '00000000-0000-4000-8000-000000000002', 'left'),
       ('00000000-0000-4000-8000-0000000000aa', 'p-kicked', '00000000-0000-4000-8000-000000000003', 'kicked')`,
  );
}

describe('migration 0029', () => {
  it('runs on a database with rows in those places', async () => {
    await pool.query(sql(LAST));
  });

  it('drops the two match columns and keeps the match', async () => {
    const cols = await columns('matches');
    expect(cols).not.toContain('visibility');
    expect(cols).not.toContain('aborted_reason');
    expect((await pool.query("SELECT 1 FROM sbr.matches WHERE code = 'DEAD01'")).rowCount).toBe(1);
  });

  it("turns retired entry states into 'eliminated' and accepts only the live ones", async () => {
    const states = await pool.query<{ state: string }>(
      'SELECT state FROM sbr.match_entries ORDER BY player_id',
    );
    expect(states.rows.map((r) => r.state)).toEqual(['eliminated', 'eliminated']);
    await expect(
      pool.query("UPDATE sbr.match_entries SET state = 'left' WHERE player_id = 'p-left'"),
    ).rejects.toThrow(/match_entries_state_check/);
  });

  it('removes an unheld role, keeps a held one and every account', async () => {
    const roles = await pool.query<{ id: string }>(
      "SELECT id FROM sbr.roles WHERE id IN ('security_admin', 'moderator') ORDER BY id",
    );
    expect(roles.rows.map((r) => r.id)).toEqual(['moderator']);
    expect((await pool.query('SELECT 1 FROM sbr.accounts')).rowCount).toBe(3);
    expect((await pool.query('SELECT 1 FROM sbr.role_assignments')).rowCount).toBe(1);
  });
});
