/**
 * @file   apps/web/src/game/fitSignature.ts
 * @module web/game
 * @brief  The text that tells the kit's fit when a wide screen's layout may have changed.
 *
 * Responsibility: reads it from the view that is on screen (the landed one), not from the server's
 *                 seq: a draw reaches the page one flight earlier than its ball lands, and a refit
 *                 then (the kit's fit costs about 300 ms of style work, one custom property per
 *                 step) froze the drum and the rolling ball at the start of every draw (owner view
 *                 2026-12-12, measured in the production build). The log link and its count come
 *                 with this view too ("Whole match log (5)", 44 px over once). The draws' own count
 *                 is not read: the row of "Last numbers" holds its five places from the first
 *                 draw (./LastNumbers), so a draw changes no box. The stage is: in the final an
 *                 out row names its cut and points (../components/Standings), which widens the
 *                 standings' column. So does a further digit of the widest points, and the first
 *                 completion after the first of a pattern adds "+1 more", a line in "Patterns
 *                 reached" (played match of 2026-12-13: both left a column cut until the next
 *                 refit).
 * Depends on:     ../playback (type)
 * Used by:        ./WideArena, ../host/WideConsole
 * Spec:           docs/concepts/fit-audit.md §12
 */
import type { PlaybackView } from '../playback.js';

// `screen`: what else the screen knows that changes its layout (the moment, a followed player).
export function fitSignature(view: PlaybackView, screen: string): string {
  const patterns = Object.values(view.roundPatterns);
  const shown = [
    view.currentStage,
    view.standings.length,
    String(Math.max(0, ...view.standings.map((s) => s.points))).length,
    view.banners.length,
    patterns.length,
    patterns.filter((p) => p.firsts.length + p.later > 1).length,
  ];
  return `${shown.join(' ')} ${screen}`;
}
