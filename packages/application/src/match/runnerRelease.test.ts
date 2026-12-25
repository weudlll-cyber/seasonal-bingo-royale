/**
 * @file   packages/application/src/match/runnerRelease.test.ts
 * @module application/match
 * @brief  A match that is not running and idle leaves the runner's cache; a running one stays.
 *
 * Responsibility: `sweepIdle` drops lobby, finished and aborted matches nobody asked for within
 *                 the idle time, tells the release listeners, and loads the match again when it
 *                 is asked for; a running match, a recently used one, one still in use and one
 *                 only listed (`peek`) are handled as described.
 * Depends on:     vitest, ./fakes, ./ports (types)
 * Spec:           docs/spec/02-software-architecture.md §5.2
 */
import { describe, expect, it } from 'vitest';

import { fakeEngine } from './fakes.js';
import type { MatchStatus } from './ports.js';

const IDLE = 1000;

async function cachedMatch(status: MatchStatus) {
  const ctx = fakeEngine();
  const m = await ctx.engine.create(
    {
      title: 't',
      gameType: 'royale',
      drawMode: 'host',
      missedNumbers: { kind: 'noAutoMark' },
      maxPlayers: 10,
    },
    null,
  );
  const runner = ctx.engine.runner;
  await runner.current(m.id);
  runner.update(m.id, (x) => ({ ...x, record: { ...x.record, status } }));
  const released: string[] = [];
  runner.onRelease((id) => released.push(id));
  let loads = 0;
  const load = ctx.store.load.bind(ctx.store);
  ctx.store.load = (id: string) => {
    loads += 1;
    return load(id);
  };
  return { ctx, runner, id: m.id, released, loads: () => loads };
}

const nobody = (): boolean => false;

describe('the runner releases idle matches', () => {
  it.each<MatchStatus>(['lobby', 'finished', 'aborted'])(
    'drops a %s match after the idle time and loads it again when asked for',
    async (status) => {
      const t = await cachedMatch(status);
      t.ctx.clock.t += IDLE;
      expect(t.runner.sweepIdle(IDLE, nobody)).toEqual([t.id]);
      expect(t.released).toEqual([t.id]);
      await t.runner.current(t.id);
      expect(t.loads()).toBe(1);
    },
  );

  it('keeps a running match however long it is idle', async () => {
    const t = await cachedMatch('running');
    t.ctx.clock.t += 100 * IDLE;
    expect(t.runner.sweepIdle(IDLE, nobody)).toEqual([]);
    await t.runner.current(t.id);
    expect(t.loads()).toBe(0);
    expect(t.released).toEqual([]);
  });

  it('keeps a match used within the idle time, and one a screen is still in', async () => {
    const t = await cachedMatch('finished');
    t.ctx.clock.t += IDLE - 1;
    expect(t.runner.sweepIdle(IDLE, nobody)).toEqual([]);
    t.ctx.clock.t += IDLE;
    expect(t.runner.sweepIdle(IDLE, () => true)).toEqual([]);
    expect(t.runner.sweepIdle(IDLE, nobody)).toEqual([t.id]);
  });

  it('does not count a listing as use, but a command or a screen is', async () => {
    const t = await cachedMatch('lobby');
    t.ctx.clock.t += IDLE - 1;
    await t.runner.peek(t.id);
    t.ctx.clock.t += 1;
    expect(t.runner.sweepIdle(IDLE, nobody)).toEqual([t.id]);
    await t.runner.current(t.id);
    t.ctx.clock.t += IDLE - 1;
    await t.runner.current(t.id);
    t.ctx.clock.t += IDLE - 1;
    expect(t.runner.sweepIdle(IDLE, nobody)).toEqual([]);
  });

  it('leaves a match with a command under way for the next sweep', async () => {
    const t = await cachedMatch('lobby');
    t.ctx.clock.t += IDLE;
    let finish = (): void => undefined;
    const running = t.runner.serial(t.id, () => new Promise<void>((resolve) => (finish = resolve)));
    expect(t.runner.sweepIdle(IDLE, nobody)).toEqual([]);
    await new Promise((resolve) => setTimeout(resolve, 0));
    finish();
    await running;
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(t.runner.sweepIdle(IDLE, nobody)).toEqual([t.id]);
  });
});
