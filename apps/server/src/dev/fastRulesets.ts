/**
 * @file   apps/server/src/dev/fastRulesets.ts
 * @module server/dev
 * @brief  The development-only fast test profile: a short royale for the acceptance play-through.
 *
 * Responsibility: a copy of the published royale default with one round per stage, 12
 *                 draws in the qualification and elimination rounds, and a final that ends
 *                 at the first completed row instead of the first full house — so a match
 *                 with 8 players plays in about three minutes. The classic types keep their
 *                 published defaults (their rounds end when every prize is won). Built as a
 *                 new object; the published defaults are never changed. Development only:
 *                 the create route accepts `testProfile: 'fast'` only when `dev` is on.
 *                 `shortRoyale` is the shape both this profile and the demo match share: the
 *                 two timed stages of the default, one round each, and a final that ends at
 *                 the first completed row.
 * Depends on:     @sbr/contracts
 * Used by:        ../http/routes/matchInput.ts, ./demoLeague, ./demoMatch (shortRoyale)
 * Spec:           docs/spec/12-testing-strategy.md §4, §8; docs/spec/01-game-design.md §7
 */
import { RulesetSchema, royaleRealtimeDefault, type Ruleset } from '@sbr/contracts';

const FAST_DRAWS = 12;

type Stage = NonNullable<Ruleset['stages']>[number];

// A copy of the published royale default with one round in each of its stages: the first two as
// the default has them, each with the changes given, then a final that ends at the first completed
// row. `over` changes the ruleset itself (the demo match's Winter shield).
export function shortRoyale(
  qualification: Partial<Stage>,
  elimination: Partial<Stage>,
  over: Partial<Ruleset> = {},
): Ruleset {
  const [first, second] = royaleRealtimeDefault.stages ?? [];
  if (first === undefined || second === undefined) {
    throw new Error('royale default without its stages');
  }
  return RulesetSchema.parse({
    ...royaleRealtimeDefault,
    ...over,
    stages: [
      { ...first, rounds: 1, ...qualification },
      { ...second, rounds: 1, ...elimination },
      {
        kind: 'final',
        rounds: 1,
        roundEnd: { kind: 'firstBingo', graceDraws: 0 },
        scoreCarry: { kind: 'reset' },
        stageMultiplier: 1,
        activePatterns: ['rows-1'],
      },
    ],
  });
}

function fastRoyale(): Ruleset {
  const stage = { roundEnd: { kind: 'drawCount', draws: FAST_DRAWS } } as const;
  return shortRoyale(stage, stage);
}

// The fast test ruleset of a game type, or null when the published default applies.
export function fastRuleset(
  gameType: Ruleset['gameType'],
): { readonly name: string; readonly ruleset: Ruleset } | null {
  return gameType === 'royale'
    ? { name: 'royale-realtime-fast-test', ruleset: fastRoyale() }
    : null;
}
