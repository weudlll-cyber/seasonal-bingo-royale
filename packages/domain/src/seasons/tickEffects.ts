/**
 * @file   packages/domain/src/seasons/tickEffects.ts
 * @module domain/seasons
 * @brief  Advance active effects by one draw and reset per-draw counters (01 §8.2).
 *
 * Responsibility: `onDraw` decrements the remaining-draws counters of multiplier and
 *                 growth and drops expired entries. `onMarkInsideGrowth` is its companion:
 *                 the match engine calls it after each mark during a growth window, and it
 *                 bumps growth's `nthMark` so the next mark inside the window gets a
 *                 larger bonus.
 * Depends on:     ./effectState
 * Used by:        ../index, ../match/evolveLifecycle,
 *                 ../match/markResolver
 * Spec:           docs/spec/01-game-design.md §8.2 (durations never negative; non-stacking)
 */
import type { EffectState } from './effectState.js';

export function onDraw(state: EffectState): EffectState {
  return {
    ...state,
    multiplier: decay(state.multiplier),
    growth: decay(state.growth),
  };
}

export function onMarkInsideGrowth(state: EffectState): EffectState {
  if (state.growth === null) return state;
  return { ...state, growth: { ...state.growth, nthMark: state.growth.nthMark + 1 } };
}

// remainingDraws counts the draws still to come after the current one: an effect for "the
// next N draws" covers the draw where it reaches 0 and ends on the one after (audit-3 G3: it
// ended a draw early, while the screen still said "1 more number").
function decay<T extends { readonly remainingDraws: number }>(effect: T | null): T | null {
  if (effect === null) return null;
  const next = effect.remainingDraws - 1;
  return next >= 0 ? { ...effect, remainingDraws: next } : null;
}
