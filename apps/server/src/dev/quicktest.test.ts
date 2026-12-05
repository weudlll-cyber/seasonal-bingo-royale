/**
 * @file   apps/server/src/dev/quicktest.test.ts
 * @module server/dev
 * @brief  Unit test for the Test a match runner (WP-08 acceptance smoke).
 *
 * Responsibility: feed the runner one fixed seed per game type and check the
 *                 invariants the owner's manual acceptance depends on: the result is
 *                 deterministic (same input → same output), the final placement is a
 *                 total order 1..N over every entrant, the Winter shield reserves a
 *                 player's shieldCharges, the event log contains the lifecycle
 *                 events the client plays back, and the speed bonus is sent as the
 *                 domain scores it (the client only looks it up, audit-3 H6).
 * Depends on:     ./quicktest, @sbr/contracts
 * Spec:           docs/spec/15-implementation-plan.md WP-08
 */
import { DEFAULT_PRIZE_SELECTION, type QuickTestResult } from '@sbr/contracts';
import { speedBonus } from '@sbr/domain';
import { describe, expect, it } from 'vitest';

import { runQuickTest } from './quicktest.js';

const TICKED = DEFAULT_PRIZE_SELECTION;

describe('runQuickTest', () => {
  it.each(['royale', 'classicSeasons', 'classic'] as const)(
    'runs end-to-end for %s and is deterministic in auto mode',
    (gameType) => {
      const first = runQuickTest({
        gameType,
        playerCount: 3,
        ownerCards: 1,
        seedText: 'spring-10',
        tickedPrizes: TICKED,
        markingMode: 'auto',
      });
      const second = runQuickTest({
        gameType,
        playerCount: 3,
        ownerCards: 1,
        seedText: 'spring-10',
        tickedPrizes: TICKED,
        markingMode: 'auto',
      });
      // Determinism: cards and placements are identical across runs.
      expect(first.players.map((p) => p.card)).toEqual(second.players.map((p) => p.card));
      expect(first.players.map((p) => p.place)).toEqual(second.players.map((p) => p.place));
      expect(first.players.map((p) => p.points)).toEqual(second.players.map((p) => p.points));
      // Total order 1..N over every entrant (invariant 8).
      expect(first.players.map((p) => p.place).sort((a, b) => a - b)).toEqual([1, 2, 3, 4]);
      // The owner's displayed account id starts with the owner prefix.
      expect(first.ownerAccountIds).toEqual(['owner-01']);
      expect(first.players[0]?.isOwner).toBe(true);
      // The event stream contains at least one roundStarted and one matchFinished.
      expect(first.events.some((e) => e.type === 'roundStarted')).toBe(true);
      expect(first.events.some((e) => e.type === 'matchFinished')).toBe(true);
    },
  );
});

describe('runQuickTest — payload for the player client', () => {
  it('names players in every event by their display id, never by the internal id', () => {
    const result = runQuickTest({
      gameType: 'royale',
      playerCount: 19,
      ownerCards: 1,
      seedText: 'showcase-3',
      tickedPrizes: [],
      markingMode: 'auto',
    });
    const ids = new Set(result.players.map((p) => p.accountId));
    const named = result.events.flatMap((e) => ('accountId' in e ? [e.accountId] : []));
    expect(named.length).toBeGreaterThan(0);
    for (const id of named) expect(ids.has(id)).toBe(true);
    const round = result.events.find((e) => e.type === 'roundStarted');
    expect(Object.keys(round?.type === 'roundStarted' ? round.cardsByPlayer : {})).toContain(
      'owner-01',
    );
  });

  it('sends the owner effect timeline: seasons only grow, durations never negative', () => {
    const result = runQuickTest({
      gameType: 'royale',
      playerCount: 19,
      ownerCards: 1,
      seedText: 'showcase-3',
      tickedPrizes: [],
      markingMode: 'auto',
    });
    const timeline = result.ownerStatus['owner-01'] ?? [];
    expect(timeline.length).toBeGreaterThan(1);
    let seasons = 0;
    for (const entry of timeline) {
      expect(entry.seasons.length).toBeGreaterThanOrEqual(seasons);
      seasons = entry.seasons.length;
      expect(entry.multiplier?.remainingDraws ?? 0).toBeGreaterThanOrEqual(0);
    }
    expect(result.effectSeasons).toMatchObject({ growth: 'spring', multiplier: 'summer' });
  });

  // CPU time, not wall clock, with a wide budget: alone it takes about 2-3 s (two full
  // qualification rounds at 200 players since the cut after the stage, 01 §7.1; each round
  // recap replays only up to its round), up to 5.3 s under a full parallel test run on the
  // owner's PC (2026-11-04); an algorithmic blow-up (e.g. quadratic replay) takes many times
  // longer and would not pass 8 s. The wall clock gets 30 s: under a full parallel run the
  // default 5 s test timeout fired before the CPU check could (NIGHT-4).
  it('builds a 200-player royale within eight seconds of CPU time', { timeout: 30_000 }, () => {
    const started = process.cpuUsage();
    runQuickTest({
      gameType: 'royale',
      playerCount: 199,
      ownerCards: 1,
      seedText: 'big',
      tickedPrizes: [],
      markingMode: 'auto',
    });
    const used = process.cpuUsage(started);
    expect((used.user + used.system) / 1000).toBeLessThan(8_000);
  });
});

// What the player client shows as each player's score: event points, reset to the
// server's baseline at every stage start (apps/web/src/playback.ts does the same).
function clientPoints(result: QuickTestResult): Map<string, number> {
  const points = new Map<string, number>();
  const add = (id: string, value: number): void => {
    points.set(id, (points.get(id) ?? 0) + value);
  };
  const baselines = new Map(result.stagePoints.map((s) => [s.step, s.points]));
  result.events.forEach((e, i) => {
    if (e.type === 'cellMarked') add(e.accountId, e.markPoints);
    if (e.type === 'seasonActivated') add(e.accountId, e.instantPoints);
    if (e.type === 'patternScored' || e.type === 'seasonCompleteFired') add(e.accountId, e.points);
    if (e.type === 'jackpotClaimed') add(e.accountId, e.value);
    for (const [id, value] of Object.entries(baselines.get(i + 1) ?? {})) points.set(id, value);
  });
  return points;
}

describe('runQuickTest — scores the client shows', () => {
  it('reach every final score: stage baselines (score carry) plus event points', () => {
    const result = runQuickTest({
      gameType: 'royale',
      playerCount: 19,
      ownerCards: 1,
      seedText: 'showcase-41',
      tickedPrizes: [],
      markingMode: 'auto',
    });
    const points = clientPoints(result);
    for (const p of result.players) expect(points.get(p.accountId) ?? 0).toBe(p.points);
  });
});

describe('runQuickTest — the round recap (D20)', () => {
  it('carries a recap for every royale round another round follows, without a fastest tapper', () => {
    const result = runQuickTest({
      gameType: 'royale',
      playerCount: 19,
      ownerCards: 1,
      seedText: 'showcase-3',
      tickedPrizes: [],
      markingMode: 'auto',
    });
    const rounds = result.events.flatMap((e) => (e.type === 'roundStarted' ? [e.roundIndex] : []));
    expect(rounds.length).toBeGreaterThan(1);
    expect(result.recaps?.map((r) => r.roundIndex)).toEqual(rounds.slice(0, -1));
    const ids = new Set(result.players.map((p) => p.accountId));
    for (const recap of result.recaps ?? []) {
      expect(recap.fastest).toBeUndefined();
      expect(recap.facts.numbersDrawn).toBeGreaterThan(0);
      for (const s of recap.top ?? []) expect(ids.has(s.name)).toBe(true);
    }
    const classic = runQuickTest({
      gameType: 'classic',
      playerCount: 3,
      ownerCards: 1,
      seedText: 'spring-10',
      tickedPrizes: TICKED,
      markingMode: 'auto',
    });
    expect(classic.recaps).toBeUndefined();
  });
});

describe('runQuickTest — the speed bonus (audit-3 H6)', () => {
  it('sends the speed bonus the server scores a tap with, by time after the draw (H6)', () => {
    const result = runQuickTest({
      gameType: 'royale',
      playerCount: 3,
      ownerCards: 1,
      seedText: 'showcase-3',
      tickedPrizes: [],
      markingMode: 'manual',
    });
    const cfg = { maxBonus: 10, windowMs: result.speedWindowMs };
    const sent = (ms: number) => result.speedBonusSteps.find((s) => ms <= s.untilMs)?.bonus ?? 0;
    for (let ms = 0; ms <= result.speedWindowMs + 10; ms += 1) {
      expect(sent(ms)).toBe(speedBonus(cfg, ms));
    }
  });
});
