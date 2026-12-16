/**
 * @file   apps/web/src/game/ResultSide.tsx
 * @module web/game
 * @brief  What a wide result shows in its right column: the rules line and the buttons.
 *
 * Responsibility: on the wide result the final list has the left column's whole height; the line
 *                 that says how places are decided and the buttons after the match stand in the
 *                 column on the right, for every viewer: one without a card (owner answer of
 *                 2026-12-15) and a player with one (owner order of 2026-12-16: under the list the
 *                 chat strip cut the buttons at 1024x600).
 * Depends on:     react, ../components/FinalPlacement (PlacementRule), ../types, ./EndActions
 * Used by:        ./WideArena, ../host/WideConsole
 * Spec:           docs/spec/01-game-design.md §13
 */
import type { ReactElement } from 'react';

import { PlacementRule } from '../components/FinalPlacement.js';
import type { QuickTestResult } from '../types.js';
import { EndActions } from './EndActions.js';

export function ResultSide({
  gameType,
  host,
  code,
}: {
  readonly gameType: QuickTestResult['gameType'];
  readonly host: boolean;
  readonly code: string;
}): ReactElement {
  return (
    <div className="result-side">
      <PlacementRule gameType={gameType} />
      <EndActions host={host} code={code} call />
    </div>
  );
}
