/**
 * @file   apps/web/src/game/ResultSide.tsx
 * @module web/game
 * @brief  A result without an own card: the rules line and the buttons in its right column.
 *
 * Responsibility: on the wide result a viewer without an own card (a spectator, the host's console)
 *                 has nothing but the final list on the left, so the list gets the column's whole
 *                 height; the line that says how places are decided and the buttons after the match
 *                 stand in the free column on the right (owner answer of 2026-12-15, one rule for
 *                 every such viewer). A player with an own card keeps the rules line under the
 *                 list; the buttons stand on the right there too (./WideArena, 2026-12-16).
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
