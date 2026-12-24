/**
 * @file   apps/web/src/playbackTypes.ts
 * @module web
 * @brief  Shapes of the Test a match playback view-model (WP-08).
 *
 * Responsibility: the view-model the components render: players with their current
 *                 cards and marks, the owner's cut outcome, prize winners, banners, the
 *                 patterns of the round (first and own), points at elimination and shield
 *                 saves (from the server's cut facts).
 *                 Kept apart from the fold in ./playback.ts, which re-exports them.
 * Depends on:     ./types
 * Used by:        ./playback, ./playbackScoring, ./standingsOrder
 * Spec:           docs/spec/01-game-design.md §3a, §7, §13; docs/spec/15-implementation-plan.md WP-08
 */
import type { Card, OwnerStatus, QuickTestResult, Season } from './types.js';

export interface Banner {
  readonly key: string;
  readonly text: string;
  // The match-wide round the line belongs to (a cut belongs to the round it ended).
  readonly round: number;
}

export interface PlayerView {
  readonly accountId: string;
  readonly isOwner: boolean;
  readonly cards: readonly Card[];
  readonly marks: readonly (readonly boolean[])[];
  // The round the cards were dealt in, its stage, and the numbers drawn in it: a player who is
  // out keeps the card of their last round with that round's draws (never a later round's).
  readonly cardRound: number | null;
  readonly cardStage: number | null;
  readonly cardDraws: readonly number[];
  readonly points: number;
  readonly seasonsActivated: number;
  // The seasons the player has activated, in activation order, each once (royale).
  readonly seasons: readonly Season[];
  readonly eliminated: boolean;
  // Match-wide round in which the player was cut, null while still in the match.
  readonly eliminatedRound: number | null;
  // Number of the cut that eliminated the player (1 = first cut), null while in.
  readonly eliminatedCut: number | null;
  // The player's points at the moment of elimination (server), null while in.
  readonly outPoints: number | null;
  // The player's place among those out in the same cut, as the server ranked them (0 =
  // best, the tie-break chain of 01 §8.4); null while in.
  readonly outRank: number | null;
  // Every cut the Winter shield saved the player in, and how far below the line they were.
  readonly shieldSaves: readonly ShieldSave[];
}

export interface ShieldSave {
  readonly cut: number;
  readonly placesBelow: number;
}

// One pattern of the round: who completed it first, and whether the viewer has it.
export interface RoundPattern {
  // Everyone the server gave the first-player bonus (several on one draw, D45).
  readonly firsts: readonly string[];
  readonly mine: boolean;
  // How many completions came after the first ones (the host console's "+N more").
  readonly later: number;
  // The draw it was first completed on (its index in the round and its ball).
  readonly firstDraw?: { readonly index: number; readonly item: number };
  // What the server gave the viewer's card when it completed the pattern (the first bonus and the
  // stage included) and whether that completion was first: for the won pill (../game/PatternWon).
  readonly award?: { readonly points: number; readonly first: boolean };
}

export type CutOutcome = 'survived' | 'saved' | 'eliminated';

export interface CutView {
  // Counts cuts so far; a new value means a new cut screen.
  readonly number: number;
  // The match round the cut followed.
  readonly round: number;
  readonly owners: readonly {
    readonly accountId: string;
    readonly outcome: CutOutcome;
    // Saved by the shield: how many places below the cut line the owner was.
    readonly placesBelow?: number;
  }[];
}

export interface PrizeWin {
  // Draw number and deciding ball, e.g. "draw 37 (G 52)".
  readonly decided: string;
  readonly accountIds: readonly string[];
}

export interface PlaybackView {
  readonly currentStage: number;
  readonly currentRound: number;
  // The stage of the current or just ended round (during a pause the next stage may
  // already be current).
  readonly roundStage: number;
  readonly drawsSoFar: readonly number[];
  readonly totalDraws: number;
  readonly standings: readonly PlayerView[];
  readonly owners: readonly PlayerView[];
  readonly ownerStatus: Readonly<Record<string, OwnerStatus | null>>;
  readonly lastCut: CutView | null;
  // Classic types: winners per prize key, with the draw number that awarded it.
  readonly prizeWinners: Readonly<Record<string, PrizeWin>>;
  readonly banners: readonly Banner[];
  // The patterns completed in the current round, by prize key (royale, 01 §8.1).
  readonly roundPatterns: Readonly<Record<string, RoundPattern>>;
  // The current round has ended: its last number is still shown, but taps are closed.
  readonly roundOver: boolean;
  readonly finished: boolean;
}

// What the screens of a played-through match take: the result and the view of it.
export interface PlaybackProps {
  readonly result: QuickTestResult;
  readonly view: PlaybackView;
}
