/**
 * @file   apps/web/src/game/ordinal.ts
 * @module web/game
 * @brief  A place as an English ordinal: 1st, 2nd, 3rd, 4th … 11th, 12th, 13th … 21st, 22nd.
 *
 * Responsibility: pure text for the player's large place on the arena (owner decision of
 *                 2026-12-05). The place itself is the server's; nothing is computed here.
 * Used by:        ../components/OwnerStatusPanel
 * Spec:           docs/spec/01-game-design.md §13
 */

const SUFFIXES: Readonly<Record<number, string>> = { 1: 'st', 2: 'nd', 3: 'rd' };

export function ordinal(place: number): string {
  // 11, 12 and 13 take "th" whatever their last digit.
  const suffix = place % 100 >= 11 && place % 100 <= 13 ? 'th' : (SUFFIXES[place % 10] ?? 'th');
  return `${String(place)}${suffix}`;
}
