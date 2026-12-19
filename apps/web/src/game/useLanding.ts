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
 *                 A draw that was already there (a reload, a late joiner: the newest of the first
 *                 log the screen had, `known`, which shows no bar) or one that follows the
 *                 previous within the animation's length is not held. `ball.arrival` tells the
 *                 ball whether to play the animation (never under reduced motion; the hold and
 *                 the bar's wait stay, they follow the server's timing, not the dressing). The
 *                 landing counts from when the update reached the page (`receivedAt`, from the
 *                 WebSocket room), not from a render that came late (measured 2026-12-08). An
 *                 update that came late lands the ball here later than on the server: with the
 *                 server's landing time (`landsAt`) and the session's clock offset the bar runs
 *                 that much shorter and ends with the server's window (`lateMs`, 2026-12-08). The
 *                 event log is folded once per update and per landing, not on every render (a
 *                 render for a timer folded thousands of events again, 2026-12-07).
 * Depends on:     react, @sbr/contracts, ../playback, ../shell/session, ../types (type), ../useReducedMotion,
 *                 ./liveTypes (type), ./useDrawArrival
 * Used by:        ./MatchScreen, ../host/HostConsole
 * Spec:           docs/spec/01-game-design.md §6, §13
 */
import { landingMs } from '@sbr/contracts';
import { useEffect, useMemo, useRef, useState } from 'react';

import { playbackAt, type PlaybackView } from '../playback.js';
import { useClockOffset } from '../shell/session.js';
import type { QuickTestResult } from '../types.js';
import { useReducedMotion } from '../useReducedMotion.js';
import type { MatchSummary } from './liveTypes.js';
import { useDrawArrival } from './useDrawArrival.js';

// How the newest draw reaches the ball.
export interface Arrival {
  // The draw came while the screen was open: the window's bar waits for its landing.
  readonly fresh: boolean;
  // The draw was already there when the screen first had the match (a reload, a late join): its
  // window may be over on the server, so it shows no bar (owner answer of 2026-12-15).
  readonly known: boolean;
  // The machine plays its animation (fresh, and motion is on).
  readonly animate: boolean;
  // How long after the draw the ball lands.
  readonly ms: number;
  // When the draw reached the page (performance.now()): the ball's animation and the bar start
  // from here, so a render that came late does not push the landing back (2026-12-08).
  readonly at: number;
  // The ball has landed: the number is announced.
  readonly landed: boolean;
  // How much later the ball lands here than on the server's clock (an update that came late):
  // the bar runs that much shorter, so it ends with the server's window (2026-12-08). 0 for a
  // draw that was already there, or when the server's landing or the clock offset is unknown.
  readonly lateMs: number;
}

// When a fresh draw's ball lands on the server's clock, and the offset to that clock.
export interface ServerLanding {
  readonly landsAt: number | undefined;
  readonly offsetMs: number | null;
}

// How much later the ball lands on this page (`arrivedAt` + `landingMs`, performance.now())
// than the server's landing (`landsAt`, server ms since the epoch, moved to this page's clock
// with the offset); `now` pairs both clocks at one moment. Never below 0: a bar is never
// longer than the window.
export function lateBehindServer(
  arrivedAt: number,
  landingMs: number,
  server: ServerLanding,
  now = { perf: performance.now(), epoch: Date.now() },
): number {
  if (server.landsAt === undefined || server.offsetMs === null) return 0;
  const serverLandsAtPerf = now.perf - (now.epoch + server.offsetMs - server.landsAt);
  return Math.max(0, Math.round(arrivedAt + landingMs - serverLandsAtPerf));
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

// `receivedAt`: when the update reached the page (performance.now()), else the render's time;
// `landsAt`: when its draw lands on the server's clock, when the update said so.
export function useLanding(
  result: QuickTestResult | undefined,
  match: LandingMatch | undefined,
  receivedAt?: number,
  landsAt?: number,
): Landed {
  const events = result?.events ?? NO_EVENTS;
  const newest = useMemo(() => newestDraw(events), [events]);
  const ms = landingFor(match);
  const reduced = useReducedMotion();
  const target = newest.index;
  const known = useKnownDraw(result !== undefined, target);
  const fresh = useDrawArrival(target, ms, newest.open && ms > 0 && !known);
  const server = { landsAt, offsetMs: useClockOffset() };
  const { at, lateMs } = useArrivedAt(target, receivedAt, ms, server);
  // The draw on its way: its item while its ball has not landed, else null.
  const pending = useLandedAt(target, fresh, at + ms) < target ? newest.item : null;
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
  const arrival = {
    fresh,
    known,
    animate: fresh && !reduced,
    ms,
    at,
    landed: pending === null,
    // A draw that was already there runs its whole bar.
    lateMs: fresh ? lateMs : 0,
  };
  return { view, ball: { draws, arrival } };
}

// Whether the newest draw (log index `target`) is the one of the first log this screen had: it was
// there before the screen was, even when the match came after the first render (a reload loads it
// while the hook is already mounted). `loaded`: the match's log is here.
function useKnownDraw(loaded: boolean, target: number): boolean {
  const first = useRef<number | null>(null);
  if (first.current === null && loaded) first.current = target;
  return target >= 0 && target === first.current;
}

// The same for a live screen's state (null while it loads).
export function useLiveLanding(
  live: {
    readonly view: QuickTestResult;
    readonly match: LandingMatch;
    readonly receivedAt?: number;
    readonly landsAt?: number;
  } | null,
): Landed {
  return useLanding(live?.view, live?.match, live?.receivedAt, live?.landsAt);
}

// When the newest draw reached the page (the update's arrival, never later than the render in
// which the draw first shows) and how late its landing is behind the server's; kept until the
// next draw.
function useArrivedAt(
  target: number,
  receivedAt: number | undefined,
  landingMs: number,
  server: ServerLanding,
): { readonly at: number; readonly lateMs: number } {
  const seen = useRef({ target, at: performance.now(), lateMs: 0 });
  if (seen.current.target !== target) {
    const now = performance.now();
    const at = Math.min(now, receivedAt ?? now);
    seen.current = { target, at, lateMs: lateBehindServer(at, landingMs, server) };
  }
  return seen.current;
}

// The log index of the newest draw whose ball has landed: a fresh draw at `landsAt`
// (performance.now()), any other at once.
function useLandedAt(target: number, fresh: boolean, landsAt: number): number {
  const [landedAt, setLandedAt] = useState(target);
  useEffect(() => {
    if (!fresh) {
      setLandedAt(target);
      return undefined;
    }
    const timer = setTimeout(
      () => {
        setLandedAt(target);
      },
      Math.max(0, landsAt - performance.now()),
    );
    return () => {
      clearTimeout(timer);
    };
  }, [target, fresh, landsAt]);
  // A draw that is not fresh is never held, even on the render before the effect.
  return fresh ? landedAt : target;
}
