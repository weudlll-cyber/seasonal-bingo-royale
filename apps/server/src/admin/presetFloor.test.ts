/**
 * @file   apps/server/src/admin/presetFloor.test.ts
 * @module server/admin
 * @brief  A stored live preset below the shortest draw interval is raised to it, nothing else.
 *
 * Responsibility: 4 s and 5 s (the speeds before D12 of 2026-12-08) become 5.5 s in the
 *                 ruleset's interval and the Organizer's speeds; values at or above the floor,
 *                 the rest of the document and asynchronous presets stay; a preset already
 *                 raised gives null (so the start after the update changes nothing again).
 * Depends on:     vitest, @sbr/contracts, ./presetFloor
 * Spec:           docs/spec/01-game-design.md §5 (D12)
 */
import { DEFAULT_RULESETS } from '@sbr/contracts';
import { describe, expect, it } from 'vitest';

import { raisedPreset } from './presetFloor.js';

const ruleset = (name: string) => {
  const r = DEFAULT_RULESETS.find((d) => d.name === name)?.ruleset;
  if (r === undefined) throw new Error(name);
  return r;
};

// A preset as a build before D12 stored it: 5 s interval, quick 4 s.
const OLD = {
  name: 'Battle royale',
  gameType: 'royale',
  mode: 'realtime',
  status: 'published',
  publishedAt: 0,
  ruleset: {
    ...ruleset('royale-realtime'),
    draws: { ...ruleset('royale-realtime').draws, intervalMsRealtime: 5_000 },
  },
  organizer: {
    description: 'Club night',
    players: { min: 2, max: 200, start: 20 },
    speedsMs: { relaxed: 8_000, normal: 5_000, quick: 4_000 },
    starts: { now: true, at: true, whenFull: true },
  },
};

describe('stored presets below the shortest interval (D12, 2026-12-08)', () => {
  it('raises 4 s and 5 s to 5.5 s and leaves everything else', () => {
    const r = raisedPreset(OLD);
    expect(r?.floorMs).toBe(5_500);
    const next = r?.next as typeof OLD;
    expect(next.ruleset.draws.intervalMsRealtime).toBe(5_500);
    expect(next.organizer.speedsMs).toEqual({ relaxed: 8_000, normal: 5_500, quick: 5_500 });
    expect({ ...next, ruleset: OLD.ruleset, organizer: OLD.organizer }).toEqual(OLD);
    expect(next.ruleset.marking).toEqual(OLD.ruleset.marking);
    expect(next.organizer.description).toBe('Club night');
  });

  it('changes nothing a second time, nor on an asynchronous preset', () => {
    const once = raisedPreset(OLD)?.next;
    expect(once).toBeDefined();
    expect(raisedPreset(once ?? {})).toBeNull();
    const async = { ...OLD, mode: 'async', ruleset: ruleset('royale-async') };
    expect(raisedPreset(async)).toBeNull();
  });

  it('raises a preset stored without the Organizer part, and keeps it without one', () => {
    const { organizer: _left, ...bare } = OLD;
    const next = raisedPreset(bare)?.next as Record<string, unknown>;
    expect(next['organizer']).toBeUndefined();
    expect((next['ruleset'] as typeof OLD.ruleset).draws.intervalMsRealtime).toBe(5_500);
  });
});
