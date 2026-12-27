/**
 * @file   packages/contracts/src/http/myMatches.ts
 * @module contracts/http
 * @brief  `mine` in GET /api/v1/matches: the signed-in player's matches that are not over (D39).
 *
 * Responsibility: the wire shape of the lobby's "My matches", sent with the lobby list in one
 *                 answer (so both show the same state): every match the account joined
 *                 that is in its lobby, counting down or running, asynchronous and realtime,
 *                 with what the lobby needs to say where it stands (the start, the round,
 *                 cuts survived or the cut that put the player out, "new" for an unseen
 *                 asynchronous match). The server reads it in one
 *                 query; the client only puts it into words.
 * Used by:        ../index, apps/server (http/routes/myMatches), apps/web (game/MyMatches)
 * Spec:           docs/spec/05-api-design.md §2.2; docs/spec/01-game-design.md §11, §13 (D39)
 */

export interface MyMatch {
  readonly code: string;
  readonly title: string;
  readonly mode: 'realtime' | 'async';
  readonly status: 'lobby' | 'running';
  // A test round (K139): the list shows the kit's TEST badge beside it.
  readonly testRound: boolean;
  // The end of the running start countdown (`START_COUNTDOWN_MS`); null before it runs.
  readonly startsAt: number | null;
  // An announced start time (01 §7.6, D16); null without one.
  readonly startAt: number | null;
  // "Start when full": the match starts when every place is taken.
  readonly startsWhenFull: boolean;
  // Every place is taken (the lobby card's own fact when the list has the match).
  readonly full: boolean;
  // When an asynchronous lobby starts or closes (D33, D34); null for realtime.
  readonly lobbyClosesAt: number | null;
  // The newest round that started (0-based); null before the first.
  readonly roundIndex: number | null;
  // Cuts the player came through, and the cut (1-based) that put the player out (null while in).
  readonly cutsSurvived: number;
  readonly outInCut: number | null;
  // An asynchronous match has events the player has not seen yet: the lobby's "new" marker,
  // the only notification (D54); cleared when the player opens the match. Always false for realtime.
  readonly news: boolean;
}
