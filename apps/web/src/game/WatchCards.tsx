/**
 * @file   apps/web/src/game/WatchCards.tsx
 * @module web/game
 * @brief  The live cards a player who is out, or a spectator, watches (D24).
 *
 * Responsibility: "Top 4 still in": the cards of the best players still in as the server
 *                 names them (a phone shows the first 2, ./arena.css), each with the player's
 *                 figure as a bust (../components/PlayerFigure), place and name (no points: the
 *                 standings beside the cards show them, owner decision of 2026-12-11), the marks as they happen (the fold of the public cellMarked events) in
 *                 the look of a player's own card without its B I N G O row (the column colours
 *                 are on the balls; decision of 2026-12-08), and "1 to go: <pattern>" from the server (a
 *                 head is one line (the name ends in an ellipsis; the whole name is its title) and
 *                 "1 to go" is a mark at its end, out of the text flow, the patterns for a screen
 *                 reader and as its hint, owner decisions of 2026-11-28 and 2026-12-11). The cards stand in the
 *                 standings' order, #1 #2 on top and #3 #4 below; when places swap, the cards
 *                 glide calmly to their new slots in 400 ms (./useGlide; none under reduced
 *                 motion; owner decision of 2026-12-07, replacing the stable slots). A followed
 *                 player's card alone and larger with "Back to the top 4"; when that player goes
 *                 out, the top again with a line saying so.
 * Depends on:     react, @seasonal/kit/react (useScrollTabStop), ../components/CardGrid,
 *                 ../components/PlayerFigure,
 *                 ../useReducedMotion, ./labels, ../playback, ../types, ./useGlide,
 *                 ./watch.css
 * Used by:        ./ArenaCards
 * Spec:           docs/spec/01-game-design.md §13 (D24)
 */
import { useScrollTabStop } from '@seasonal/kit/react';
import type { ReactElement } from 'react';

import { CardGrid } from '../components/CardGrid.js';
import { PlayerBust } from '../components/PlayerFigure.js';
import { useReducedMotion } from '../useReducedMotion.js';
import { prizeName } from './labels.js';
import type { PlaybackView, PlayerView } from '../playback.js';
import type { WatchView } from '../types.js';
import { useGlide } from './useGlide.js';
import './watch.css';

// How long two cards take to swap their places.
const GLIDE_MS = 400;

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
  // The standings' order: #1 #2 on top, #3 #4 below; a swap glides (none under reduced motion).
  const names = following ? [target.accountId] : watch.top;
  const grid = useGlide<HTMLDivElement>(names.join(' '), GLIDE_MS, useReducedMotion());
  useScrollTabStop(grid);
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
      {/* On a phone the cards scroll sideways: the kit makes the row a tab stop while it scrolls
          (WCAG 2.1.1). */}
      <div className="watch-grid" role="group" aria-label="Watched cards" ref={grid}>
        {names.map((name) => {
          const player = view.standings.find((p) => p.accountId === name);
          return player === undefined ? null : (
            <WatchedCard
              key={name}
              player={player}
              place={view.standings.indexOf(player) + 1}
              oneToGo={watch.oneToGo[name] ?? []}
            />
          );
        })}
      </div>
    </section>
  );
}

function WatchedCard({
  player,
  place,
  oneToGo,
}: {
  readonly player: PlayerView;
  readonly place: number;
  readonly oneToGo: readonly string[];
}): ReactElement | null {
  const card = player.cards[0];
  if (card === undefined) return null;
  const heading = (
    <p className="watch-head" title={`#${String(place)} ${player.accountId}`}>
      <span className="watch-who">
        <PlayerBust name={player.accountId} /> <strong>#{String(place)}</strong>
      </span>
      {/* A mark at the end of the place's line, never a line of its own: the four cards of a low
          window need every pixel of height (owner decision of 2026-12-11). */}
      {oneToGo.length > 0 ? (
        <span className="watch-togo" title={oneToGo.map(prizeName).join(', ')}>
          1 to go<span className="watch-togo__names">: {oneToGo.map(prizeName).join(', ')}</span>
        </span>
      ) : null}{' '}
      {/* The name has the card's whole width: at least 10 characters show (2026-12-14). */}
      <strong className="watch-name">{player.accountId}</strong>
    </p>
  );
  return (
    <div
      className="live-card watch-card"
      data-testid={`watch-card-${player.accountId}`}
      data-glide={player.accountId}
    >
      <CardGrid
        accountId={player.accountId}
        card={card}
        marks={player.marks[0] ?? []}
        heading={heading}
        letters={false}
      />
    </div>
  );
}
