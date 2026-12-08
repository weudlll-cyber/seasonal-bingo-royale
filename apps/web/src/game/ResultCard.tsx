/**
 * @file   apps/web/src/game/ResultCard.tsx
 * @module web/game
 * @brief  The card on a royale's final result, with a heading saying whose and which it is.
 *
 * Responsibility: owner decision of 2026-12-07. A player sees their own card as it was at the
 *                 end of their last round: their marks and the numbers drawn in that round only
 *                 (../playback keeps them per player), headed "Your card · round 2 · out in cut
 *                 2" or "Your card · final". A small button "Winner's card" shows the winner's
 *                 final card (the server sends it to every viewer once the match is over) and
 *                 "Your card" goes back. A spectator sees the winner's card with its heading.
 *                 The winner's card heading has the winner's full figure, laughing
 *                 (../components/PlayerFigure, 2026-12-08). Nothing to tap; display only.
 * Depends on:     react, ../components/PlayerFigure, ../playback (types), ./LiveCard,
 *                 ./useLiveMatch (types)
 * Used by:        ./WideArena
 * Spec:           docs/spec/01-game-design.md §13; docs/concepts/arena-look.md
 */
import { useState, type ReactElement } from 'react';

import { PlayerFull } from '../components/PlayerFigure.js';
import type { PlaybackView, PlayerView } from '../playback.js';
import { LiveCard } from './LiveCard.js';
import type { LiveState } from './useLiveMatch.js';

// The card's heading: whose it is and from which round.
export function resultCardHeading(
  player: PlayerView,
  whose: 'own' | 'winner',
  finalStage: boolean,
): string {
  const who = whose === 'own' ? 'Your card' : `${player.accountId}'s card`;
  if (finalStage) return `${who} · final${whose === 'winner' ? ' · winner' : ''}`;
  const round = `round ${String((player.cardRound ?? 0) + 1)}`;
  const cut = player.eliminatedCut === null ? '' : ` · out in cut ${String(player.eliminatedCut)}`;
  return `${who} · ${round}${cut}`;
}

// The winner of the match (place 1), with a card to show.
export function winnerWithCard(live: LiveState, view: PlaybackView): PlayerView | undefined {
  const id = live.view.players.find((p) => p.place === 1)?.accountId;
  const winner = view.standings.find((p) => p.accountId === id);
  return winner !== undefined && winner.cards.length > 0 ? winner : undefined;
}

export function ResultCard({
  live,
  view,
}: {
  readonly live: LiveState;
  readonly view: PlaybackView;
}): ReactElement | null {
  const own = view.owners[0];
  const winner = winnerWithCard(live, view);
  const [showWinner, setShowWinner] = useState(own === undefined);
  const shown = showWinner || own === undefined ? winner : own;
  if (shown === undefined) return null;
  const canSwitch = own !== undefined && winner !== undefined && winner.accountId !== own.accountId;
  const toggle = (
    <button
      type="button"
      className="sk-btn"
      data-testid="result-card-switch"
      onClick={() => {
        setShowWinner(!showWinner);
      }}
    >
      {showWinner ? 'Your card' : "Winner's card"}
    </button>
  );
  return (
    <ShownCard
      live={live}
      player={shown}
      whose={shown === own ? 'own' : 'winner'}
      toggle={canSwitch ? toggle : null}
    />
  );
}

// The card shown, under its heading and the switch.
function ShownCard(props: {
  readonly live: LiveState;
  readonly player: PlayerView;
  readonly whose: 'own' | 'winner';
  readonly toggle: ReactElement | null;
}): ReactElement | null {
  const { live, player } = props;
  const card = player.cards[0];
  if (card === undefined) return null;
  const finalStage = live.view.stagePlan[player.cardStage ?? -1]?.kind === 'final';
  return (
    <div className="own-cards result-card" data-testid="result-card">
      <div className="result-card-head">
        <p className="sk-caption" data-testid="result-card-heading">
          {/* The winner's full figure, laughing, beside the heading that names them. */}
          {props.whose === 'winner' ? (
            <PlayerFull name={player.accountId} size="2.5em" happy />
          ) : null}{' '}
          {resultCardHeading(player, props.whose, finalStage)}
        </p>
        {props.toggle}
      </div>
      <LiveCard
        key={player.accountId}
        code={live.match.code}
        cardIndex={0}
        card={card}
        marks={player.marks[0] ?? []}
        draws={player.cardDraws}
        roundOver
        canTap={false}
      />
    </div>
  );
}
