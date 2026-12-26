/**
 * @file   apps/web/src/host/asyncTiming.ts
 * @module web/host
 * @brief  Timing of an asynchronous match on the host's side: the time zone, the minutes check.
 *
 * Responsibility: the time zone an asynchronous match's quiet hours are read in (the host's
 *                 browser's, sent with a new match), and the plain message for minutes between
 *                 timed draws outside one minute to one day (01 §5), which the console's draw
 *                 control shows. The quiet hours and the interval of a new match come from its
 *                 preset (admin-area §3); the server checks everything as well.
 * Depends on:     @sbr/contracts (ASYNC_DRAW_INTERVAL_MS)
 * Used by:        ./startForm, ./HostDrawControls
 * Spec:           docs/spec/01-game-design.md §5, §11; docs/concepts/admin-area.md §3
 */
import { ASYNC_DRAW_INTERVAL_MS } from '@sbr/contracts';

// The server's range for timed draws of an asynchronous match, in minutes (1 to 1440).
const MIN_MINUTES = ASYNC_DRAW_INTERVAL_MS.min / 60_000;
const MAX_MINUTES = ASYNC_DRAW_INTERVAL_MS.max / 60_000;

// The time zone the quiet hours are read in: the host's browser's.
export const browserTimeZone = (): string => Intl.DateTimeFormat().resolvedOptions().timeZone;

// The plain message for minutes outside one minute to one day (01 §5), or null.
export function minutesProblem(minutes: number): string | null {
  return minutes >= MIN_MINUTES && minutes <= MAX_MINUTES
    ? null
    : `Pick ${String(MIN_MINUTES)} to ${String(MAX_MINUTES)} minutes between draws.`;
}
