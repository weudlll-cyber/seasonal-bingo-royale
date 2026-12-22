/**
 * @file   apps/web/src/game/WatchCards.tsx
 * @module web/game
 * @brief  The live cards a player who is out, or a spectator, watches (D24).
 *
 * Responsibility: "Top 4 still in": the cards of the best players still in as the server
 *                 names them, each with the player's figure as a bust (../components/PlayerFigure),
 *                 place and name (no points: the standings beside the cards show them, owner
 *                 decision of 2026-12-11), the marks as they happen (the fold of the public
 *                 cellMarked events) in the look of a player's own card without its B I N G O row
 *                 (the column colours are on the balls; decision of 2026-12-08). All four are in
 *                 sight on every screen (owner decision of 2026-12-16): they stand in two pairs
 *                 that wrap as units, four across or two by two (between rounds two by two, their column taking
 *                 its width first; owner decision of 2026-12-17). A head keeps room for the first
 *                 ten characters of every shown name (so the four cards are one size) and carries
 *                 the full name. While a pattern is one number away in a running round, a large "1",
 *                 named "1 to go", stands in the card's free centre cell instead of its star (owner
 *                 decisions of 2026-12-16 and 2026-12-17). The cards stand in the standings' order,
 *                 #1 #2 before #3 #4; when places swap, they fade in at their new slots in
 *                 400 ms, never travelling across a neighbour (./useSettle; none under reduced motion;
 *                 owner decisions of 2026-12-07 and 2026-12-22). A
 *                 followed player's card alone and larger with "Back to the top 4"; when that
 *                 player goes out, the top again with a line saying so.
 * Depends on:     react, ../components/CardGrid, ../components/PlayerFigure, ../useReducedMotion,
 *                 ./labels, ../playback, ../types, ./useSettle, ./watch.css
 * Used by:        ./ArenaCards
 * Spec:           docs/spec/01-game-design.md §13 (D24); docs/notes/watched-cards-history.md
 */
import type { ReactElement } from 'react';

import { CardGrid } from '../components/CardGrid.js';
import { PlayerBust } from '../components/PlayerFigure.js';
import { useReducedMotion } from '../useReducedMotion.js';
import { prizeName } from './labels.js';
import type { PlaybackView, PlayerView } from '../playback.js';
import type { WatchView } from '../types.js';
import { useSettle } from './useSettle.js';
import './watch.css';

// How long two cards take to swap their places.
const SETTLE_MS = 400;
// The characters of a name that are always in sight (owner rule of 2026-12-14).
const NAME_SHOWN = 10;

const shownName = (name: string): string =>
  name.length > NAME_SHOWN ? `${name.slice(0, NAME_SHOWN)}…` : name;

interface WatchCardsProps {
  readonly watch: WatchView;
  readonly view: PlaybackView;
  // The player this screen follows, null for the top 4.
  readonly followed: string | null;
  readonly onBack: () => void;
}

export function WatchCards({ watch, view, followed, onBack }: WatchCardsProps): ReactElement {
  const target =
    followed === null ? undefined : view.standings.find((p) => p.accountId === followed);
  const following = target !== undefined && !target.eliminated;
  // The standings' order: #1 #2 on top, #3 #4 below; a swap fades in (none under reduced motion).
  const names = following ? [target.accountId] : watch.top;
  const grid = useSettle<HTMLDivElement>(names.join(' '), SETTLE_MS, useReducedMotion());
  const shown = names
    .map((name) => view.standings.find((p) => p.accountId === name))
    .filter((p) => p !== undefined);
  // One floor for every head: the widest of the shown names' first characters.
  const floor = shown.map((p) => shownName(p.accountId)).join('\n');
  return (
    <section
      className={`watch-cards${following ? ' is-following' : ''}`}
      data-testid="watch-cards"
      aria-label={following ? `${target.accountId}'s card` : 'The top 4 still in'}
    >
      {followed !== null && !following ? (
        <p className="watch-note" role="status" data-testid="watch-followed-out">
          {followed} is out — back to the top 4
        </p>
      ) : null}
      {following ? (
        <button type="button" className="sk-btn watch-back" onClick={onBack}>
          Back to the top 4
        </button>
      ) : null}
      {/* Two pairs that wrap as units: four across where the column holds them, else two by
          two, never three and one (between rounds always two by two, ./watch.css). */}
      <div className="watch-grid" role="group" aria-label="Watched cards" ref={grid}>
        {[shown.slice(0, 2), shown.slice(2)].map((pair, index) =>
          pair.length === 0 ? null : (
            <div className="watch-pair" key={index}>
              {pair.map((player) => (
                <WatchedCard
                  key={player.accountId}
                  player={player}
                  place={view.standings.indexOf(player) + 1}
                  oneToGo={view.roundOver ? [] : (watch.oneToGo[player.accountId] ?? [])}
                  floor={floor}
                />
              ))}
            </div>
          ),
        )}
      </div>
    </section>
  );
}

function WatchedCard({
  player,
  place,
  oneToGo,
  floor,
}: {
  readonly player: PlayerView;
  readonly place: number;
  // None once the round is over.
  readonly oneToGo: readonly string[];
  // The text whose width every name box keeps at least.
  readonly floor: string;
}): ReactElement | null {
  const card = player.cards[0];
  if (card === undefined) return null;
  const heading = (
    <p className="watch-head" title={`#${String(place)} ${player.accountId}`}>
      <span className="watch-who">
        <PlayerBust name={player.accountId} /> <strong>#{String(place)}</strong>
      </span>
      {/* The full name is the text and the tooltip; past the floor it ends in an ellipsis. */}
      <strong className="watch-name" title={player.accountId} data-floor={floor}>
        <span className="watch-name__text">{player.accountId}</span>
      </strong>
    </p>
  );
  return (
    <div
      className="live-card watch-card"
      data-testid={`watch-card-${player.accountId}`}
      data-settle={player.accountId}
    >
      <CardGrid
        accountId={player.accountId}
        card={card}
        marks={player.marks[0] ?? []}
        heading={heading}
        letters={false}
        centre={oneToGo.length > 0 ? <ToGo patterns={oneToGo} /> : undefined}
      />
    </div>
  );
}

// The words are wider than a cell, so the cell shows the number; its hint and accessible name say
// "1 to go" and the patterns.
function ToGo({ patterns }: { readonly patterns: readonly string[] }): ReactElement {
  const named = `1 to go: ${patterns.map(prizeName).join(', ')}`;
  return (
    <span className="watch-togo" role="img" aria-label={named} title={named}>
      1
    </span>
  );
}
