/**
 * @file   apps/web/src/components/CellFace.tsx
 * @module web
 * @brief  What one card cell shows and how it is coloured (01 §4, §3a, §13).
 *
 * Responsibility: shared by the owner's tappable card and the read-only cards. A
 *                 royale season cell shows its number with the season icon and a
 *                 season-coloured frame; a classicSeasons symbol cell shows its icon on the
 *                 card colour, framed in its season colour; the free centre shows a star. On the small read-only cards (`badge`) a season
 *                 cell's ring encloses only its number and the icon sits as a small badge on the
 *                 ring's top edge, on its own season colour, so no line crosses it (owner
 *                 decision of 2026-12-06, evening); the badge stands beside the number's own box
 *                 (`.cell-num`), never over a digit (owner finding of 2026-12-07).
 *                 Colours come from the live card's --cell-* values, else the theme tokens.
 *                 Until a round's card is there the server sends a stand-in with 0 in every
 *                 cell (apps/server/src/view/clientView.ts, EMPTY_CARD): no number is 0, so
 *                 such a cell is empty (`isUndealt`), never a grid of zeros (2026-12-14).
 * Depends on:     react, ./SeasonIcon, ./SeasonShape (the badge's plain shape), ../types
 * Used by:        ./OwnerCard, ./CardGrid
 * Spec:           docs/spec/01-game-design.md §3a, §4, §13
 */
import type { CSSProperties, ReactElement } from 'react';

import { SeasonIcon } from './SeasonIcon.js';
import { SeasonShape } from './SeasonShape.js';
import { SEASON_NAMES, seasonColor, seasonOfSymbol, type Card, type Season } from '../types.js';

export function seasonOfCell(card: Card, index: number): Season | null {
  const cell = card.cells[index];
  if (cell?.kind === 'symbol') return seasonOfSymbol(cell.value);
  const position = card.seasonCells?.indexOf(index) ?? -1;
  return SEASON_NAMES[position] ?? null;
}

// A marked cell sits on its filled ball: its season icon is the one-colour silhouette in the
// cell's own ink (dark on the season colours, 5:1 or more), so it is never lost on its own colour.
const MARKED_INK = 'var(--cell-marked-ink, var(--sk-color-on-season))';

export function CellFace({
  card,
  index,
  marked = false,
  badge = false,
}: {
  card: Card;
  index: number;
  marked?: boolean;
  badge?: boolean;
}): ReactElement {
  const cell = card.cells[index];
  const season = seasonOfCell(card, index);
  if (cell === undefined || cell.kind === 'free')
    return (
      <span aria-label="free" style={{ display: 'block', lineHeight: 1 }}>
        ★
      </span>
    );
  if (cell.kind === 'symbol' && season !== null)
    return <SeasonIcon season={season} size="1.6rem" ink={marked} inkColor={MARKED_INK} />;
  return (
    // The gap keeps the icon under the number clear of the number's text box (owner finding of
    // 2026-12-07, e2e/seasonIcons.spec).
    <span style={{ display: 'grid', placeItems: 'center', rowGap: '2px', lineHeight: 1 }}>
      {season !== null && badge ? (
        // The badge stands beside the number's own box, so it never covers a digit
        // (../game/arenaCards.css; owner finding of 2026-12-07).
        <span className="cell-num">
          {numberText(cell)}
          <span className="cell-season-badge" style={{ background: seasonColor(season) }}>
            <SeasonShape season={season} />
          </span>
        </span>
      ) : (
        numberText(cell)
      )}
      {season !== null && !badge ? (
        <SeasonIcon
          season={season}
          size="var(--cell-icon, 0.8rem)"
          ink={marked}
          inkColor={MARKED_INK}
        />
      ) : null}
    </span>
  );
}

export function isUndealt(cell: Card['cells'][number]): boolean {
  return cell.kind === 'number' && cell.value === 0;
}

function numberText(cell: Card['cells'][number]): string {
  if (isUndealt(cell)) return '';
  return cell.kind === 'number' ? String(cell.value) : '?';
}

export function cellBoxStyle(card: Card, index: number, marked: boolean): CSSProperties {
  const season = seasonOfCell(card, index);
  const isFree = card.cells[index]?.kind === 'free';
  // CSS variables with the Test a match's values as fallbacks: the live card sets them to
  // the design tokens (the card as the hero element, packages/ui).
  const base = isFree
    ? 'var(--cell-free-bg, var(--sk-color-border-strong))'
    : 'var(--cell-bg, var(--sk-color-surface-2))';
  const background = base;
  return {
    width: 'var(--cell-size, 2.6rem)',
    height: 'var(--cell-size, 2.6rem)',
    display: 'grid',
    placeItems: 'center',
    fontSize: 'var(--cell-font, 1rem)',
    fontWeight: 'var(--cell-weight, 400)',
    borderRadius: 'var(--cell-radius, 0.25rem)',
    border: season === null ? '2px solid transparent' : `2px solid ${seasonColor(season)}`,
    // Marked cells get a filled tone and a check outline, not only a colour change.
    background: marked ? 'var(--cell-marked-bg, var(--sk-color-solid))' : background,
    // The live card sets --cell-*; the Test a match's cards fall back to the theme tokens.
    color: marked
      ? 'var(--cell-marked-ink, var(--sk-color-on-solid))'
      : 'var(--cell-ink, var(--sk-color-text))',
    boxShadow: marked ? 'inset 0 0 0 3px var(--cell-marked-ring, var(--sk-color-accent))' : 'none',
    cursor: 'pointer',
    padding: 0,
  };
}
