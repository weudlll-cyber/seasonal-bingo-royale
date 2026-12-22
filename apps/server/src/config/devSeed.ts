/**
 * @file   apps/server/src/config/devSeed.ts
 * @brief  Draws that repeat: the development seed of the sweep's server (owner answer of 2026-12-17).
 *
 * Responsibility: with `SBR_DEV_SEED` (development only, ./env refuses it otherwise) every match
 *                 is sealed with that seed and takes the next counted id, so its draws, derived
 *                 from both (`sbr/draw/<match id>/<round>`), are those of the run before. Counted
 *                 ids start at 1 in every process: only for a database made empty for the run.
 * Depends on:     ./env (type)
 * Used by:        ../http/app
 * Spec:           docs/spec/12-testing-strategy.md §4
 */
import type { Env } from './env.js';

export interface MatchRandomness {
  readonly randomSeed?: () => Uint8Array;
  readonly randomId?: () => string;
}

export function matchRandomness(env: Env): MatchRandomness {
  const seed = env.SBR_DEV_SEED;
  if (seed === undefined) return {};
  let matches = 0;
  return {
    randomSeed: () => new Uint8Array(Buffer.from(seed, 'hex')),
    randomId: () => {
      matches += 1;
      return `00000000-0000-4000-8000-${matches.toString(16).padStart(12, '0')}`;
    },
  };
}
