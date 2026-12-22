/**
 * @file   apps/web/src/components/CardGrid.tsx
 * @module web
 * @brief  Read-only 5×5 card with per-cell mark state (WP-08).
 *
 * Responsibility: lay out a card under its B I N G O letters (none on a watched card, whose
 *                 column colours are on its balls; decision of 2026-12-08) with season cells and
 *                 marks as the server reported them; used for bot cards when the owner plays without a card,
 *                 and for the cards a player out or a spectator watches (D24), with a heading of
 *                 their own and the cell size of the surrounding card look (--cell-size). The free
 *                 centre shows its star, or what the caller puts there (`centre`). A cell
 *                 carries its column's tone and its season (`data-tone`, `data-season`), which the
 *                 arena look shades as glossy balls (../game/glossBall.css).
 * Depends on:     react, ./BingoHeader, ./CellFace, ../types
 * Used by:        ./OwnerArea, ../game/WatchCards
 * Spec:           docs/spec/15-implementation-plan.md WP-08, docs/spec/01-game-design.md §4, §3a
 */
import type { ReactElement, ReactNode } from 'react';

import { BingoHeader } from './BingoHeader.js';
import { CellFace, cellBoxStyle, seasonOfCell } from './CellFace.js';
import { columnTone, type Card } from '../types.js';

interface CardGridProps {
  readonly accountId: string;
  readonly card: Card;
  readonly marks: readonly boolean[];
  // Shown above the grid instead of the name.
  readonly heading?: ReactNode;
  // The B I N G O row above the numbers (default shown).
  readonly letters?: boolean;
  // Shown in the free centre cell instead of its star.
  readonly centre?: ReactNode;
}

export function CardGrid({
  accountId,
  card,
  marks,
  heading,
  letters = true,
  centre,
}: CardGridProps): ReactElement {
  return (
    <div style={{ display: 'grid', gap: '0.25rem' }}>
      {heading ?? <strong>{accountId}</strong>}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(5, var(--cell-size, 2.6rem))',
          gap: '2px',
        }}
      >
        {letters ? <BingoHeader /> : null}
        {card.cells.map((cell, i) => (
          <div
            key={i}
            data-marked={marks[i] === true}
            data-tone={columnTone(i)}
            data-season={seasonOfCell(card, i) ?? undefined}
            style={cellBoxStyle(card, i, marks[i] ?? false)}
          >
            {cell.kind === 'free' && centre !== undefined ? (
              centre
            ) : (
              <CellFace card={card} index={i} marked={marks[i] === true} badge />
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
