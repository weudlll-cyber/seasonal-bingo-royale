/**
 * @file   apps/web/src/game/useLanding.ts
 * @module web/game
 * @brief  A live screen's view with the newest draw held back until its ball has landed (01 §6).
 *
 * Responsibility: the speed window opens when the drawn ball has landed and is visible (owner
 *                 decision of 2026-12-07), `landingMs` after the draw, as the server counts it
 *                 (@sbr/contracts drawTiming). Until then the newest draw rides only on the ball
 *                 (`ball.draws`): the cards, their glow and taps, "Last numbers", the standings
 *                 and the screen reader get it, and everything logged after it, at the landing.
 *                 A draw that was already there (a reload, a late joiner) or one that follows the
 *                 previous within the animation's length is not held. `ball.arrival` tells the
 *                 ball whether to play the animation (never under reduced motion; the hold and
 *                 the bar's wait stay, they follow the server's timing, not the dressing). The
 *                 event log is folded once per update and per landing, not on every render (a
 *                 render for a timer folded thousands of events again, 2026-12-07).
 * Depends on:     react, @sbr/contracts, ../playback, ../types (type), ../useReducedMotion,
 *                 ./liveTypes (type), ./useDrawArrival
 * Used by:        ./MatchScreen, ../host/HostConsole
 * Spec:           docs/spec/01-game-design.md §6, §13
 */
import { landingMs } from '@sbr/contracts';
import { useEffect, useMemo, useState } from 'react';

import { playbackAt, type PlaybackView } from '../playback.js';
import type { QuickTestResult } from '../types.js';
import { useReducedMotion } from '../useReducedMotion.js';
import type { MatchSummary } from './liveTypes.js';
import { useDrawArrival } from './useDrawArrival.js';

// How the newest draw reaches the ball.
export interface Arrival {
  // The draw came while the screen was open: the window's bar waits for its landing.
  readonly fresh: boolean;
  // The machine plays its animation (fresh, and motion is on).
  readonly animate: boolean;
  // How long after the draw the ball lands.
  readonly ms: number;
  // The ball has landed: the number is announced.
  readonly landed: boolean;
}

export interface BallFeed {
  // The round's draws with the newest one, even while it is on its way.
  readonly draws: readonly number[];
  readonly arrival: Arrival;
}

export interface Landed {
  readonly view: PlaybackView | null;
  readonly ball: BallFeed;
}

const NO_EVENTS: QuickTestResult['events'] = [];

// The newest draw in the log (index -1: none yet), and whether its round still runs (nothing
// ended it yet).
function newestDraw(events: QuickTestResult['events']): {
  readonly index: number;
  readonly item: number;
  readonly open: boolean;
} {
  let open = true;
  for (let i = events.length - 1; i >= 0; i -= 1) {
    const ev = events[i];
    if (ev?.type === 'drawMade') return { index: i, item: ev.item, open };
    if (ev?.type === 'roundEnded' || ev?.type === 'matchFinished') open = false;
  }
  return { index: -1, item: 0, open: false };
}

// What the landing reads of a match: its draw mode, interval and mode.
type LandingMatch = Pick<MatchSummary, 'settings' | 'mode'>;

// No match yet (loading): nothing lands.
const landingFor = (match: LandingMatch | undefined): number =>
  match === undefined ? 0 : landingMs(match.settings, match.mode);

export function useLanding(
  result: QuickTestResult | undefined,
  match: LandingMatch | undefined,
): Landed {
  const events = result?.events ?? NO_EVENTS;
  const newest = useMemo(() => newestDraw(events), [events]);
  const ms = landingFor(match);
  const reduced = useReducedMotion();
  const target = newest.index;
  const fresh = useDrawArrival(target, ms, newest.open && ms > 0);
  // The draw on its way: its item while its ball has not landed, else null.
  const pending = useLandedAt(target, fresh, ms) < target ? newest.item : null;
  const cutoff = pending === null ? events.length : target;
  const view = useMemo(
    () => (result === undefined ? null : playbackAt(result, cutoff)),
    [result, cutoff],
  );
  const shown = view?.drawsSoFar;
  const draws = useMemo(
    () => (pending === null ? (shown ?? []) : [...(shown ?? []), pending]),
    [pending, shown],
  );
  const arrival = { fresh, animate: fresh && !reduced, ms, landed: pending === null };
  return { view, ball: { draws, arrival } };
}

// The same for a live screen's state (null while it loads).
export function useLiveLanding(
  live: { readonly view: QuickTestResult; readonly match: LandingMatch } | null,
): Landed {
  return useLanding(live?.view, live?.match);
}

// The log index of the newest draw whose ball has landed: a fresh draw `ms` after it came,
// any other at once.
function useLandedAt(target: number, fresh: boolean, ms: number): number {
  const [landedAt, setLandedAt] = useState(target);
  useEffect(() => {
    if (!fresh) {
      setLandedAt(target);
      return undefined;
    }
    const timer = setTimeout(() => {
      setLandedAt(target);
    }, ms);
    return () => {
      clearTimeout(timer);
    };
  }, [target, fresh, ms]);
  // A draw that is not fresh is never held, even on the render before the effect.
  return fresh ? landedAt : target;
}
