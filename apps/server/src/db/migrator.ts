/**
 * @file   apps/server/src/db/migrator.ts
 * @module server/db
 * @brief  SQL migration runner. Reads .sql files from migrations/, applies in order.
 *
 * Responsibility: apply pending migrations under a single transaction each, record the
 *                 result in sbr.schema_migrations (name + sha256 + applied_at), all under one
 *                 pg advisory lock so two runners never apply a file at once. Reject a
 *                 migration whose checksum no longer matches the recorded one — a published
 *                 migration file is immutable (10 §2, 04 §6). `unappliedMigrations` lists what
 *                 is not applied (or changed) for a server that may not migrate itself: in
 *                 production the app role only checks, the owner migrates (`cli migrate`).
 * Depends on:     pg, ./pool
 * Used by:        ../main.ts, ../cli, test/*, ../index
 * Spec:           docs/spec/04-database-design.md §6, docs/spec/02-software-architecture.md §7
 */
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

import type { DbPool } from './pool.js';

const migrationsDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), 'migrations');

interface MigrationFile {
  readonly id: string;
  readonly checksum: string;
  readonly sql: string;
}

// One fixed key ("SBRMIGRT" in ASCII) for the session lock below; no other code takes it.
const MIGRATION_LOCK_KEY = '5999448145506292308';

// Migrates under an advisory lock, so two servers (or `cli migrate` beside a starting server)
// never apply the same file at once; the second waits and then finds nothing left to do. The
// lock belongs to one connection, which is held until the work is done and the lock released.
export async function migrate(pool: DbPool): Promise<readonly string[]> {
  const holder = await pool.connect();
  try {
    await holder.query('SELECT pg_advisory_lock($1::bigint)', [MIGRATION_LOCK_KEY]);
    return await migrateLocked(pool);
  } finally {
    try {
      await holder.query('SELECT pg_advisory_unlock($1::bigint)', [MIGRATION_LOCK_KEY]);
      holder.release();
    } catch (error) {
      // The connection ends with the error, and a lock never outlives its session.
      holder.release(error instanceof Error ? error : new Error('advisory unlock failed'));
    }
  }
}

async function migrateLocked(pool: DbPool): Promise<readonly string[]> {
  await ensureMigrationsTable(pool);
  const files = listMigrations();
  const applied = await loadApplied(pool);
  const newlyApplied: string[] = [];
  for (const file of files) {
    const recorded = applied.get(file.id);
    if (recorded === undefined) {
      await applyOne(pool, file);
      newlyApplied.push(file.id);
      continue;
    }
    if (recorded !== file.checksum) {
      throw new Error(
        `migration ${file.id} has changed since it was applied: checksum ${recorded} on disk ${file.checksum}`,
      );
    }
  }
  return newlyApplied;
}

// The migration files not applied, or changed since; reads only (the app role may run it).
export async function unappliedMigrations(pool: DbPool): Promise<readonly string[]> {
  const exists = await pool.query<{ found: string | null }>(
    "SELECT to_regclass('sbr.schema_migrations')::text AS found",
  );
  const applied =
    exists.rows[0]?.found == null ? new Map<string, string>() : await loadApplied(pool);
  return listMigrations()
    .filter((file) => applied.get(file.id) !== file.checksum)
    .map((file) => file.id);
}

async function ensureMigrationsTable(pool: DbPool): Promise<void> {
  // The migrations table lives in the sbr schema (04 §1); creating the schema is also
  // the first migration's job, but we need the bootstrap row for 0001 itself.
  await pool.query('CREATE SCHEMA IF NOT EXISTS sbr');
  await pool.query(`
    CREATE TABLE IF NOT EXISTS sbr.schema_migrations (
      id text PRIMARY KEY,
      checksum text NOT NULL,
      applied_at timestamptz NOT NULL DEFAULT now()
    )
  `);
}

async function loadApplied(pool: DbPool): Promise<Map<string, string>> {
  const result = await pool.query<{ id: string; checksum: string }>(
    'SELECT id, checksum FROM sbr.schema_migrations',
  );
  return new Map(result.rows.map((row) => [row.id, row.checksum]));
}

function listMigrations(): readonly MigrationFile[] {
  const names = readdirSync(migrationsDir)
    .filter((name) => name.endsWith('.sql'))
    .sort();
  return names.map((name) => {
    const sql = readFileSync(path.join(migrationsDir, name), 'utf8');
    const checksum = createHash('sha256').update(sql).digest('hex');
    return { id: name, checksum, sql };
  });
}

async function applyOne(pool: DbPool, file: MigrationFile): Promise<void> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query(file.sql);
    await client.query('INSERT INTO sbr.schema_migrations (id, checksum) VALUES ($1, $2)', [
      file.id,
      file.checksum,
    ]);
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}
