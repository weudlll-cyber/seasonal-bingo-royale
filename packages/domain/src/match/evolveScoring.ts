/**
 * @file   packages/domain/src/match/evolveScoring.ts
 * @module domain/match
 * @brief  Per-score event handlers extracted from evolve.ts (01 §8.1–§8.5).
 *
 * Responsibility: fold the scoring events (`cellMarked`, `seasonActivated`,
 *                 `patternScored`, `classicPrizeAwarded`, `seasonCompleteFired`,
 *                 `jackpotClaimed`) into the match state. Kept here so evolve.ts stays
 *                 within the 300-line limit. Pure.
 * Depends on:     ../seasons/applyEffect, ../seasons/effectCatalog (types), ../seasons/effectState, ./matchState, ./events
 * Used by:        ./evolve
 * Spec:           docs/spec/01-game-design.md §8.1–§8.5
 */
import { applyEffect } from '../seasons/applyEffect.js';
import type { Effect } from '../seasons/effectCatalog.js';
import { markSeasonActivated } from '../seasons/effectState.js';
import type { MatchState, PlayerState, RoundState } from './matchState.js';
import type { DomainEvent } from './events.js';

export function onCellMarked(
  state: MatchState,
  ev: Extract<DomainEvent, { type: 'cellMarked' }>,
): MatchState {
  const round = state.currentRound;
  const cards = round?.cards[ev.accountId];
  const target = cards?.[ev.cardIndex];
  const player = state.players[ev.accountId];
  if (round === null || cards === undefined || target === undefined || player === undefined)
    return state;
  const marks = target.marks.slice();
  marks[ev.cellIndex] = true;
  const newCards = cards.slice();
  newCards[ev.cardIndex] = { ...target, marks };
  const lastDraw = ev.markPoints > 0 ? matchDrawIndex(state) : player.lastScoringDraw;
  // Growth non-stacking bump: a mark inside the growth window increments nthMark.
  const newGrowth =
    player.effects.growth === null
      ? player.effects.growth
      : { ...player.effects.growth, nthMark: player.effects.growth.nthMark + 1 };
  return {
    ...state,
    currentRound: { ...round, cards: { ...round.cards, [ev.accountId]: newCards } },
    players: {
      ...state.players,
      [ev.accountId]: {
        ...player,
        points: player.points + ev.markPoints,
        lastScoringDraw: lastDraw,
        effects: { ...player.effects, growth: newGrowth },
      },
    },
  };
}

// A shield arms with its margin, whichever effect armed it (Winter or Season Complete); any other
// effect leaves the margin the player has (the cut reads it: ../royale/cut).
const marginAfter = (effect: Effect, current: number): number =>
  effect.type === 'shield' ? effect.rankMargin : current;

export function onSeasonActivated(
  state: MatchState,
  ev: Extract<DomainEvent, { type: 'seasonActivated' }>,
): MatchState {
  const p = state.players[ev.accountId];
  if (p === undefined) return state;
  const effect = state.ruleset.seasons[ev.season].effect;
  const applied = applyEffect(p.effects, effect, { markedCellsInScope: 0 });
  const effects = markSeasonActivated(applied.state, ev.season);
  const shieldRankMargin = marginAfter(effect, p.shieldRankMargin);
  const lastScoringDraw = ev.instantPoints > 0 ? matchDrawIndex(state) : p.lastScoringDraw;
  return {
    ...state,
    players: {
      ...state.players,
      [ev.accountId]: {
        ...p,
        points: p.points + ev.instantPoints,
        lastScoringDraw,
        effects,
        shieldRankMargin,
      },
    },
  };
}

export function onPatternScored(
  state: MatchState,
  ev: Extract<DomainEvent, { type: 'patternScored' }>,
): MatchState {
  const round = state.currentRound;
  if (round === null) return state;
  const player = state.players[ev.accountId];
  const cards = round.cards[ev.accountId];
  const target = cards?.[ev.cardIndex];
  if (player === undefined || cards === undefined || target === undefined) return state;
  const drawIndex = Math.max(0, round.draws.length - 1);
  const firstToPrize = ev.firstInRound
    ? { ...round.firstToPrize, [ev.prizeKey]: firstAfter(round, ev, drawIndex) }
    : round.firstToPrize;
  const newCards = cards.slice();
  newCards[ev.cardIndex] = { ...target, scoredPrizes: [...target.scoredPrizes, ev.prizeKey] };
  const fullHouseBy =
    ev.prizeKey === 'fullCard' && !round.fullHouseBy.includes(ev.accountId)
      ? [...round.fullHouseBy, ev.accountId]
      : round.fullHouseBy;
  const nextPlayer: PlayerState = {
    ...player,
    points: player.points + ev.points,
    patternsCount: player.patternsCount + 1,
    lastScoringDraw: matchDrawIndex(state),
  };
  return {
    ...state,
    currentRound: {
      ...round,
      firstToPrize,
      fullHouseBy,
      cards: { ...round.cards, [ev.accountId]: newCards },
    },
    players: { ...state.players, [ev.accountId]: nextPlayer },
  };
}

// The match-wide index of the latest draw: a last scoring draw compares across rounds
// (01 §8.4; audit-3 G5: the round's own index made a later round's draw 5 come first).
function matchDrawIndex(state: MatchState): number {
  return Math.max(0, state.drawsInMatch - 1);
}

// The pattern's first-bonus record after one more taker on its draw (D45): the first
// taker's id stays; `tapAt` keeps the earliest tap among the takers.
function firstAfter(
  round: RoundState,
  ev: Extract<DomainEvent, { type: 'patternScored' }>,
  drawIndex: number,
): RoundState['firstToPrize'][string] {
  const was = round.firstToPrize[ev.prizeKey];
  const tapAt = ev.tapAt ?? null;
  if (was === undefined) return { accountId: ev.accountId, drawIndex, tapAt };
  if (tapAt === null || (was.tapAt !== null && was.tapAt <= tapAt)) return was;
  return { ...was, tapAt };
}

export function onClassicPrize(
  state: MatchState,
  ev: Extract<DomainEvent, { type: 'classicPrizeAwarded' }>,
): MatchState {
  const round = state.currentRound;
  if (round === null) return state;
  const already = round.classicAwards.some(
    (a) => a.prizeKey === ev.prizeKey && a.accountId === ev.accountId,
  );
  if (already) return state;
  // Also mark the prize as scored on every card belonging to the account; the resolver
  // reads scoredPrizes to deduplicate across subsequent marks (invariant 12).
  const playerCards = round.cards[ev.accountId];
  const nextCards =
    playerCards === undefined
      ? round.cards
      : {
          ...round.cards,
          [ev.accountId]: playerCards.map((card) =>
            card.scoredPrizes.includes(ev.prizeKey)
              ? card
              : { ...card, scoredPrizes: [...card.scoredPrizes, ev.prizeKey] },
          ),
        };
  return {
    ...state,
    currentRound: {
      ...round,
      classicAwards: [
        ...round.classicAwards,
        { prizeKey: ev.prizeKey, accountId: ev.accountId, drawIndex: ev.drawIndex },
      ],
      // Awarded prizes leave the outstanding list at once, so the round ends on the
      // draw that awards the last ticked prize (01 §3a.1, roundEnd.classicEndReason).
      outstandingPrizes: round.outstandingPrizes.filter((k) => k !== ev.prizeKey),
      cards: nextCards,
    },
  };
}

export function onSeasonComplete(
  state: MatchState,
  ev: Extract<DomainEvent, { type: 'seasonCompleteFired' }>,
): MatchState {
  const round = state.currentRound;
  const p = state.players[ev.accountId];
  if (p === undefined || round === null) return state;
  const effect = state.ruleset.seasonComplete.effect;
  const applied = applyEffect(p.effects, effect, { markedCellsInScope: 0 });
  const shieldRankMargin = marginAfter(effect, p.shieldRankMargin);
  return {
    ...state,
    players: {
      ...state.players,
      [ev.accountId]: {
        ...p,
        points: p.points + ev.points,
        seasonCompleteFired: true,
        seasonCompleteRound: round.roundIndex,
        effects: applied.state,
        shieldRankMargin,
      },
    },
  };
}

export function onJackpotClaimed(
  state: MatchState,
  ev: Extract<DomainEvent, { type: 'jackpotClaimed' }>,
): MatchState {
  const p = state.players[ev.accountId];
  if (p === undefined) return state;
  return {
    ...state,
    jackpot: {
      unclaimedRounds: state.jackpot.unclaimedRounds,
      claimedBy: ev.accountId,
      claimedAtRound: ev.roundIndex,
      value: ev.value,
    },
    players: { ...state.players, [ev.accountId]: { ...p, points: p.points + ev.value } },
  };
}
