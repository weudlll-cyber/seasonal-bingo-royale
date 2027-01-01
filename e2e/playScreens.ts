/**
 * @file   e2e/playScreens.ts
 * @module e2e
 * @brief  The screens the played match records for the screen bench (K319): the match's screens (waiting room, cancelled page, arena, spectator, between rounds, final result).
 *
 * Responsibility: `SCREENS` is the kit's `ScreenRecorder` for Bingo. A reader asks the page for one screen by
 *                 name (`window.__game.read`, apps/web/src/bench/shown.ts) and gets what the screen was
 *                 given, or nothing where it is not shown; `names` asks for the real names of the people
 *                 shown, in a fixed order, which the kit replaces with "Player N" before anything is
 *                 written. `playMatch(…, { screens: SCREENS })` reads at the lobby and at every change of
 *                 phase, and writes the recordings next to the pictures. The bench draws them
 *                 (apps/web/src/bench/mounts.tsx).
 * Depends on:     @seasonal/kit/testing
 * Used by:        ./play.spec, ./benchProof.spec
 * Spec:           docs/concepts/played-match.md "The screens it records"
 */
import type { RecordedScreen, ScreenReader, ScreenRecorder } from '@seasonal/kit/testing';

// What the page offers (apps/web/src/bench/shown.ts); the page's types are not this project's.
interface GameHook {
  readonly read: (screen: string) => RecordedScreen | undefined;
  readonly names: () => readonly string[];
}

// The screens the page names (`MatchBody`, `HostConsoleBody`, `LobbyBody`, `StartMatchBody`), each drawn by the bench from its recording.
const MATCH_SCREENS = [
  'lobby',
  'start',
  'waiting',
  'cancelled',
  'arena',
  'spectator',
  'interlude',
  'result',
  'hostLobby',
  'host',
  'hostResult',
  'hostCancelled',
] as const;
export type MatchScreen = (typeof MATCH_SCREENS)[number];

const reader =
  (screen: string): ScreenReader =>
  (page) =>
    page.evaluate(
      (name) => (window as unknown as { __game?: GameHook }).__game?.read(name),
      screen,
    );

export const SCREENS: ScreenRecorder = {
  screens: Object.fromEntries(MATCH_SCREENS.map((name) => [name, reader(name)])),
  names: (page) =>
    page.evaluate(() => (window as unknown as { __game?: GameHook }).__game?.names() ?? []),
};
