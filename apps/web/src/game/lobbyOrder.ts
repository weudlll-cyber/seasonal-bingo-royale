/**
 * @file   apps/web/src/game/lobbyOrder.ts
 * @module web/game
 * @brief  The order of the lobby's match entries (owner decision of 2026-12-06).
 *
 * Responsibility: running matches first, then matches open to join, then upcoming ones (a
 *                 lobby with a fixed start time still ahead), and the finished and cancelled
 *                 ones apart, last, under their own caption. Inside a group a fixed start time
 *                 orders earlier first; entries without one keep the server's order, which is
 *                 newest first (GET /matches), so the finished and cancelled ones stay newest
 *                 first. The server decides every fact; this only sorts what it listed.
 * Depends on:     ./liveTypes (type)
 * Used by:        ./Lobby
 * Spec:           docs/spec/01-game-design.md §13
 */
import type { MatchSummary } from './liveTypes.js';

export interface LobbyOrder {
  readonly open: readonly MatchSummary[];
  readonly done: readonly MatchSummary[];
}

// The fixed start time of a lobby, or null (host starts, or starts when full).
function startTime(m: MatchSummary): number | null {
  const rule = m.settings.startRule;
  return m.status === 'lobby' && rule.kind === 'at' ? rule.at : null;
}

// 0 running, 1 open to join, 2 upcoming.
function rank(m: MatchSummary, now: number): number {
  if (m.status === 'running') return 0;
  const at = startTime(m);
  return at !== null && at > now ? 2 : 1;
}

export function orderLobby(matches: readonly MatchSummary[], now: number): LobbyOrder {
  const done = matches.filter((m) => m.status === 'finished' || m.status === 'aborted');
  const live = matches.filter((m) => m.status === 'lobby' || m.status === 'running');
  // Array.prototype.sort is stable: equal entries keep the server's newest-first order.
  const open = [...live].sort((a, b) => {
    const byRank = rank(a, now) - rank(b, now);
    if (byRank !== 0) return byRank;
    return (startTime(a) ?? Infinity) - (startTime(b) ?? Infinity) || 0;
  });
  return { open, done };
}
