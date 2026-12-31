/**
 * @file   apps/web/src/game/fitSignature.ts
 * @module web/game
 * @brief  The text that tells the kit's fit when a wide screen's layout may have changed.
 *
 * Responsibility: reads it from the view that is on screen (the landed one), not from the server's
 *                 seq: a draw reaches the page one flight earlier than its ball lands, and a refit
 *                 then (the kit's fit costs about 300 ms of style work, one custom property per
 *                 step) froze the drum and the rolling ball at the start of every draw (owner view
 *                 2026-12-12, measured in the production build). The log link comes with this view
 *                 too ("Whole match log (5)", 44 px over once): its appearing and a further digit
 *                 of its count are read, not the count, which grows with nearly every draw and so
 *                 froze the drum about 13 times a round (2026-12-14). The draws' own count
 *                 is not read: the row of "Last numbers" holds its five places from the first
 *                 draw (./LastNumbers), so a draw changes no box. The stage is: in the final an
 *                 out row names its cut and points (../components/Standings), which widens the
 *                 standings' column. So does a further digit of the widest points, and a player going
 *                 out (the row's "out" badge, which can reach the screen after the pause's fit). A
 *                 pattern's first completion adds its "first" line, which names the player and can
 *                 wrap under the pattern, and the completion after that adds "+1 more", a line in
 *                 "Patterns reached" (played matches of 2026-12-13 and -14: each left a column cut
 *                 or the page scrolling until the next refit).
 * Depends on:     ../playback (type)
 * Used by:        ./WideArena, ../host/WideConsole
 * Spec:           docs/spec/01-game-design.md §13
 */
import type { PlaybackView } from '../playback.js';

// `screen`: what else the screen knows that changes its layout (the moment, a followed player).
export function fitSignature(view: PlaybackView, screen: string): string {
  const patterns = Object.values(view.roundPatterns);
  const shown = [
    view.currentStage,
    view.standings.length,
    String(Math.max(0, ...view.standings.map((s) => s.points))).length,
    view.standings.filter((s) => s.eliminated).length,
    view.banners.length === 0 ? 0 : String(view.banners.length).length,
    patterns.length,
    patterns.filter((p) => p.firsts.length > 0).length,
    patterns.filter((p) => p.firsts.length + p.later > 1).length,
  ];
  return `${shown.join(' ')} ${screen}`;
}
