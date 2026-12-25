/**
 * @file   apps/server/test/migratorLock.integration.test.ts
 * @module server/test
 * @brief  Two migrations at once on an empty database: one applies, the other waits and applies nothing.
 *
 * Responsibility: on a throwaway database, two `migrate` calls started together both succeed;
 *                 together they apply every file exactly once, and the lock is free afterwards.
 * Depends on:     vitest, @testcontainers/postgresql, ../src/db/migrator, ../src/db/pool, ./harness
 * Spec:           docs/spec/04-database-design.md §6
 */
import { PostgreSqlContainer, type StartedPostgreSqlContainer } from '@testcontainers/postgresql';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { migrate, unappliedMigrations } from '../src/db/migrator.js';
import { createPool, type DbPool } from '../src/db/pool.js';
import { SUITE_TIMEOUT_MS } from './harness.js';

let container: StartedPostgreSqlContainer;
let pool: DbPool;

beforeAll(async () => {
  container = await new PostgreSqlContainer('postgres:17-alpine').start();
  pool = createPool(container.getConnectionUri());
}, SUITE_TIMEOUT_MS);

afterAll(async () => {
  await pool.end();
  await container.stop();
}, SUITE_TIMEOUT_MS);

describe('migrate under the advisory lock (audit 02-28)', () => {
  it('lets two runs started together apply every file once', async () => {
    const [a, b] = await Promise.all([migrate(pool), migrate(pool)]);
    const total = await unappliedMigrations(pool);
    expect(total).toEqual([]);
    expect([...a, ...b].length).toBe(new Set([...a, ...b]).size);
    expect(Math.min(a.length, b.length)).toBe(0);
    // The lock was released: a third run takes it at once and finds nothing to do.
    expect(await migrate(pool)).toEqual([]);
  });
});
