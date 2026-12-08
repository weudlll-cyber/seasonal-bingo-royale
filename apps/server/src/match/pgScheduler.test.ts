/**
 * @file   apps/server/src/match/pgScheduler.test.ts
 * @module server/match
 * @brief  PgScheduler runs an action at its due time, not at the next poll (D12 of 2026-12-08).
 *
 * Responsibility: drive the scheduler's loop on a fake pool (rows in memory, `now()` the
 *                 fake clock) and fake timers: a timed draw and its window close must not
 *                 each wait for the 250 ms poll, or the draws drift past the set interval.
 * Depends on:     vitest, ./pgScheduler
 * Used by:        the server's unit tests
 * Spec:           docs/spec/02-software-architecture.md §5.3; docs/spec/01-game-design.md §5 (D12)
 */
import type { ScheduledAction } from '@sbr/application';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { DbPool } from '../db/pool.js';
import { PgScheduler } from './pgScheduler.js';

interface Row {
  id: string;
  match_id: string;
  kind: string;
  payload: object;
  due_at: Date;
  attempts: number;
  done: boolean;
  leased: boolean;
}

// The three statements the loop sends: insert, claim the due rows, mark one done.
function fakePool(): DbPool {
  const rows: Row[] = [];
  const query = (sql: string, params: unknown[]): Promise<{ rows: Row[] }> => {
    if (sql.includes('INSERT')) {
      const [matchId, kind, payload, dueAt] = params as [string, string, string, number];
      rows.push({
        id: String(rows.length + 1),
        match_id: matchId,
        kind,
        payload: JSON.parse(payload) as object,
        due_at: new Date(dueAt),
        attempts: 0,
        done: false,
        leased: false,
      });
      return Promise.resolve({ rows: [] });
    }
    if (sql.includes('lease_owner')) {
      const due = rows.filter((r) => !r.done && !r.leased && r.due_at.getTime() <= Date.now());
      for (const r of due) r.leased = true;
      return Promise.resolve({ rows: due });
    }
    const row = rows.find((r) => r.id === params[0]);
    if (row !== undefined) row.done = true;
    return Promise.resolve({ rows: [] });
  };
  return { query } as unknown as DbPool;
}

const action = (dueAt: number, kind: ScheduledAction['kind'] = 'draw'): ScheduledAction => ({
  matchId: 'm1',
  kind,
  dueAt,
});

describe('PgScheduler: on time (D12 of 2026-12-08)', () => {
  let pool: DbPool;
  let scheduler: PgScheduler;
  let ran: { kind: string; at: number }[];

  beforeEach(() => {
    vi.useFakeTimers();
    pool = fakePool();
    scheduler = new PgScheduler(pool);
    ran = [];
  });

  afterEach(async () => {
    await scheduler.stop();
    vi.useRealTimers();
  });

  it('runs an action at its due time, not at the next poll', async () => {
    scheduler.start((a) => {
      ran.push({ kind: a.kind, at: Date.now() });
      return Promise.resolve();
    });
    const start = Date.now();
    await scheduler.schedule(action(start + 40));
    await vi.advanceTimersByTimeAsync(45);
    expect(ran).toEqual([{ kind: 'draw', at: start + 40 }]);
  });

  it('runs an action due at once right after the one that scheduled it', async () => {
    const start = Date.now();
    scheduler.start(async (a) => {
      ran.push({ kind: a.kind, at: Date.now() });
      // A window close that finds its next draw already due (a late close).
      if (a.kind === 'close_speed_window') await scheduler.schedule(action(Date.now()));
    });
    await scheduler.schedule(action(start + 100, 'close_speed_window'));
    await vi.advanceTimersByTimeAsync(110);
    expect(ran).toEqual([
      { kind: 'close_speed_window', at: start + 100 },
      // The next tick on a zero timer, which Node runs after 1 ms; the poll would be 250 ms.
      { kind: 'draw', at: start + 101 },
    ]);
  });

  it('still polls for actions another instance scheduled', async () => {
    scheduler.start((a) => {
      ran.push({ kind: a.kind, at: Date.now() });
      return Promise.resolve();
    });
    const start = Date.now();
    // Another instance on the same database: its rows reach this loop only by the poll.
    await new PgScheduler(pool).schedule(action(start + 10));
    await vi.advanceTimersByTimeAsync(249);
    expect(ran).toEqual([]);
    await vi.advanceTimersByTimeAsync(1);
    expect(ran).toEqual([{ kind: 'draw', at: start + 250 }]);
  });
});
