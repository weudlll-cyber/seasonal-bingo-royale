/**
 * @file   packages/contracts/src/config/ruleset.test.ts
 * @module contracts/config
 * @brief  Schema tests for the ruleset document: shape, defaults, cross-field rules.
 *
 * Responsibility: lock in the ruleset's acceptance criteria — the schema accepts valid
 *                 rulesets of every game type, rejects the shape mismatches of 01 §3a
 *                 (prizes-on-royale, stages-on-classic, …), and the four shipped defaults
 *                 round-trip (docs/spec/04-database-design.md §6).
 * Depends on:     ../index (./ruleset and ./defaults through it)
 * Spec:           docs/spec/15-implementation-plan.md WP-04, docs/spec/01-game-design.md §3a
 */
import { describe, expect, it } from 'vitest';

import {
  DEFAULT_PRIZE_SELECTION,
  DEFAULT_RULESETS,
  DRAW_ANIMATION_MAX_MS,
  REALTIME_DRAW_INTERVAL_MS,
  RulesetSchema,
  shortestDrawIntervalMs,
  classicRealtimeDefault,
  classicSeasonsRealtimeDefault,
  royaleAsyncDefault,
  royaleRealtimeDefault,
  type Ruleset,
} from '../index.js';

const everyDefault: readonly Ruleset[] = [
  royaleRealtimeDefault,
  royaleAsyncDefault,
  classicSeasonsRealtimeDefault,
  classicRealtimeDefault,
];

describe('RulesetSchema — defaults', () => {
  it('ships four published defaults', () => {
    expect(DEFAULT_RULESETS.map((r) => r.name)).toEqual([
      'royale-realtime',
      'royale-async',
      'classic-seasons-realtime',
      'classic-realtime',
    ]);
  });

  it('no default lets anyone join a running match (D53)', () => {
    for (const ruleset of everyDefault) expect(ruleset.lobby.lateJoin).toBe(false);
  });

  it('every default round-trips through parse', () => {
    for (const ruleset of everyDefault) {
      expect(RulesetSchema.parse(ruleset)).toEqual(ruleset);
    }
  });

  it('royale defaults carry stages, jackpot and seasonComplete', () => {
    for (const ruleset of [royaleRealtimeDefault, royaleAsyncDefault]) {
      expect(ruleset.stages).toBeDefined();
      expect(ruleset.jackpot).toBeDefined();
      expect(ruleset.seasonComplete).toBeDefined();
      expect(ruleset.defaultPrizes).toBeUndefined();
      expect(ruleset.countsForLeaderboard).toBe(true);
    }
  });

  it('royale defaults multiply no stage: stageMultiplier 1 everywhere (D11)', () => {
    for (const ruleset of [royaleRealtimeDefault, royaleAsyncDefault]) {
      expect(ruleset.stages?.map((s) => s.stageMultiplier)).toEqual([1, 1, 1]);
    }
  });

  it('classic defaults carry defaultPrizes and no stages/jackpot', () => {
    for (const ruleset of [classicSeasonsRealtimeDefault, classicRealtimeDefault]) {
      expect(ruleset.stages).toBeUndefined();
      expect(ruleset.jackpot).toBeUndefined();
      expect(ruleset.seasonComplete).toBeUndefined();
      expect(ruleset.defaultPrizes).toEqual([...DEFAULT_PRIZE_SELECTION]);
      expect(ruleset.countsForLeaderboard).toBe(false);
    }
  });

  // D12 of 2026-12-08: the set interval is the real pace, so no default lies below it.
  it('every realtime interval leaves room for the landing, the window and 0.3 s', () => {
    for (const ruleset of everyDefault) {
      const shortest = shortestDrawIntervalMs(ruleset.marking.speedWindowMs, null);
      expect(ruleset.draws.intervalMsRealtime).toBeGreaterThanOrEqual(shortest);
    }
  });
});

describe('RulesetSchema — settings removed on 2026-12-25', () => {
  it('a stored ruleset that still carries rollover and announce loads without them', () => {
    const stored = JSON.parse(JSON.stringify(royaleRealtimeDefault)) as {
      jackpot: Record<string, unknown>;
      seasons: Record<string, Record<string, unknown>>;
    };
    stored.jackpot['rollover'] = false;
    for (const season of Object.values(stored.seasons)) season['announce'] = true;
    const parsed = RulesetSchema.parse(stored);
    expect(parsed).toEqual(royaleRealtimeDefault);
    expect(parsed.jackpot).not.toHaveProperty('rollover');
    expect(parsed.seasons).not.toHaveProperty('spring.announce');
  });
});

describe('shortestDrawIntervalMs (D12, 2026-12-08)', () => {
  it('is the landing + the longest tap time + 0.3 s', () => {
    expect(shortestDrawIntervalMs(3_000, null)).toBe(DRAW_ANIMATION_MAX_MS + 3_300);
    expect(shortestDrawIntervalMs(3_000, 5_000)).toBe(DRAW_ANIMATION_MAX_MS + 5_300);
  });

  it('counts a landing of half the interval when that is shorter, never below 2 s', () => {
    // 1 s window: I = I / 2 + 1.3 s gives 2.6 s, its landing 1.3 s.
    expect(shortestDrawIntervalMs(1_000, null)).toBe(2_600);
    expect(shortestDrawIntervalMs(500, null)).toBe(REALTIME_DRAW_INTERVAL_MS.min);
  });
});

describe('RulesetSchema — cross-field validation', () => {
  it('rejects a royale that lacks stages', () => {
    const invalid = { ...royaleRealtimeDefault, stages: undefined };
    const result = RulesetSchema.safeParse(invalid);
    expect(result.success).toBe(false);
    const issues = result.success ? [] : result.error.issues;
    expect(issues.some((issue) => issue.path.join('.') === 'stages')).toBe(true);
  });

  it('rejects a royale that ticks defaultPrizes', () => {
    const invalid = { ...royaleRealtimeDefault, defaultPrizes: ['rows-1'] };
    const result = RulesetSchema.safeParse(invalid);
    expect(result.success).toBe(false);
  });

  it('rejects a classic ruleset that still has stages', () => {
    const invalid = {
      ...classicRealtimeDefault,
      stages: royaleRealtimeDefault.stages,
    };
    const result = RulesetSchema.safeParse(invalid);
    expect(result.success).toBe(false);
  });

  it('rejects a classic ruleset without defaultPrizes', () => {
    const invalid = { ...classicRealtimeDefault, defaultPrizes: undefined };
    const result = RulesetSchema.safeParse(invalid);
    expect(result.success).toBe(false);
  });

  it('rejects a royale whose last stage is not "final"', () => {
    const stages = royaleRealtimeDefault.stages?.map((stage) =>
      stage.kind === 'final' ? { ...stage, kind: 'elimination' as const } : stage,
    );
    const invalid = { ...royaleRealtimeDefault, stages };
    expect(RulesetSchema.safeParse(invalid).success).toBe(false);
  });

  it('rejects a speed window that is at least as long as the realtime interval', () => {
    const invalid: Ruleset = {
      ...royaleRealtimeDefault,
      marking: { mode: 'manual', speedWindowMs: 10_000 },
      draws: { ...royaleRealtimeDefault.draws, intervalMsRealtime: 5_000 },
    };
    expect(RulesetSchema.safeParse(invalid).success).toBe(false);
  });

  it('rejects duplicate prize entries', () => {
    const invalid = {
      ...classicRealtimeDefault,
      defaultPrizes: ['rows-1', 'rows-1'],
    };
    expect(RulesetSchema.safeParse(invalid).success).toBe(false);
  });
});
