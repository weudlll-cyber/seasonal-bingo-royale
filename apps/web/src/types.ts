/**
 * @file   apps/web/src/types.ts
 * @module web
 * @brief  The client's view shapes (from @sbr/contracts) and their display helpers.
 *
 * Responsibility: re-export the wire shapes of the Test a match and live match view, which
 *                 live in @sbr/contracts (one source for server and client), and the small
 *                 display helpers on them: the season of a symbol, a ball's label with its
 *                 column letter (and the letter alone), a season's colour token, milliseconds
 *                 as seconds.
 * Depends on:     @sbr/contracts
 * Used by:        ./quicktest/*, ./playback, ./manualMarking, ./components/*, ./game/*, ./host/*,
 *                 ./api, ./drawControl, ./playbackScoring, ./playbackTypes,
 *                 ./useDrawTicker, ./test/quickTestFixture
 * Spec:           docs/spec/05-api-design.md §2.3; docs/spec/01-game-design.md §5, §13
 */
import { SEASON_NAMES, type Season } from '@sbr/contracts';

export {
  SEASON_NAMES,
  type Card,
  type Cell,
  type DomainEventLike,
  type Effect,
  type GameType,
  type LiveOwnFrame,
  type LiveStepFrame,
  type MarkingMode,
  type MissedNumbers,
  type OwnerStatus,
  type PlayerSummary,
  type QuickTestResult,
  type RoundEndRule,
  type Season,
  type Step,
  type WatchView,
} from '@sbr/contracts';

// classicSeasons draw items 101–104 are the season symbols (04 §3.4).
export function seasonOfSymbol(item: number): Season | null {
  return SEASON_NAMES[item - 101] ?? null;
}

// Column letters in card order; column ranges B 1–15, I 16–30, N 31–45, G 46–60, O 61–75.
export const BINGO_LETTERS = ['B', 'I', 'N', 'G', 'O'] as const;

// Milliseconds as seconds for a sentence, to one decimal at most ("3", "2.5").
export const secondsText = (ms: number): string => String(Math.round(ms / 100) / 10);

// A drawn number with its column letter, e.g. "G 52" (01 §5, D7). Symbols have no
// letter: their label is the season's name ("Winter"), shown next to the icon.
export function ballLabel(item: number): string {
  const season = seasonOfSymbol(item);
  if (season !== null) return season.charAt(0).toUpperCase() + season.slice(1);
  return `${columnLetter(item)} ${String(item)}`;
}

// The column of a drawn number (0 = B): the numbers go 15 to a column (01 §5).
const columnOf = (item: number): number => Math.floor((item - 1) / 15);

// The column letter of a drawn number ("G" for 52); "?" for anything outside 1–75 (a symbol).
function columnLetter(item: number): string {
  return BINGO_LETTERS[columnOf(item)] ?? '?';
}

// The tone of each column on the match screens' balls and cards (owner decision of 2026-12-05):
// the four seasons, then a light lilac for O. The CSS maps a tone to its colour (data-tone).
export const COLUMN_TONES = ['spring', 'summer', 'autumn', 'winter', 'lilac'] as const;
export type Tone = (typeof COLUMN_TONES)[number];

// The tone of a card column (0 = B).
export function columnTone(column: number): Tone {
  return COLUMN_TONES[column % COLUMN_TONES.length] ?? 'lilac';
}

// The tone of a drawn item: its column's for a number, its own season's for a season symbol.
export function itemTone(item: number): Tone {
  return seasonOfSymbol(item) ?? columnTone(columnOf(item));
}

// A season's colour: the design token shared with the Seasonal Entertainment website
// (01 §13, @seasonal/kit/tokens.css); text and icons on it use var(--sk-color-on-season).
export function seasonColor(season: Season): string {
  return `var(--sk-color-${season})`;
}
