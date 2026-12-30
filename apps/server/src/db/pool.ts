/**
 * @file   apps/server/src/db/pool.ts
 * @module server/db
 * @brief  Lightweight wrapper around node-postgres with a single pool per server.
 *
 * Responsibility: create and dispose a pg.Pool, expose a readiness probe used by
 *                 /readyz, and run a function in one transaction (`withTransaction`). The
 *                 pool is kept small for dev (max 10) and left to the operator to tune for
 *                 production via DATABASE_URL's `max=` query.
 * Depends on:     pg
 * Used by:        ../main.ts, ../http/app.ts, ../index, ../cli, ./migrator.ts,
 *                 ../admin/{accounts, audit, settings}, ../leaderboard/corrections,
 *                 ../auth/accounts,
 *                 ../auth/sessionPlugin, ../auth/sessions, ../auth/websiteAccounts,
 *                 ../dev/demoLeague, ../http/routes/* (auth, awaySummary, devSignIn, health,
 *                 leaderboards, matches, matchVerify, myMatches, profiles, websiteSignIn),
 *                 ../leaderboard/*, ../match/* (pgMatchStore, pgScheduler, retention, runtime,
 *                 sealedSeedCheck), ../realtime/gateway, ../view/playerNames
 * Spec:           docs/spec/04-database-design.md §1, docs/spec/02-software-architecture.md §7
 */
import pg from 'pg';

const { Pool } = pg;

export type DbPool = pg.Pool;

export function createPool(databaseUrl: string): DbPool {
  // application_name tags connections in pg_stat_activity so an operator can see which
  // server is talking to this database.
  return new Pool({ connectionString: databaseUrl, application_name: 'sbr-server', max: 10 });
}

export async function pingDatabase(pool: DbPool): Promise<void> {
  // `SELECT 1` keeps the probe cheap and sidesteps planner hints on empty tables.
  await pool.query('SELECT 1');
}

// Runs `run` in one transaction on a connection of its own: COMMIT when it returns, ROLLBACK when it
// throws (the error goes on), the connection back to the pool either way. A `run` that decides to
// refuse before it wrote anything just returns; ending that transaction with COMMIT changes nothing.
export async function withTransaction<T>(
  pool: DbPool,
  run: (client: pg.PoolClient) => Promise<T>,
): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await run(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}
