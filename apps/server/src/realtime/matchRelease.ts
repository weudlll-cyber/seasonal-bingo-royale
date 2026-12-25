/**
 * @file   apps/server/src/realtime/matchRelease.ts
 * @module server/realtime
 * @brief  The one release point for what the server keeps per match (memory ceiling).
 *
 * Responsibility: a match that is not running (lobby, finished, aborted) and was not asked for
 *                 for IDLE_MS leaves the runner's cache, unless a screen still sits in its room;
 *                 the runner then tells this module, which lets go of the match's live frame
 *                 counts, its shared replay and its snapshot mark. A running match keeps all of
 *                 it. A match asked for again is loaded from the log again.
 * Depends on:     @sbr/application (types), socket.io (types), ./liveSteps (types),
 *                 ../view/liveViews (types)
 * Used by:        ./gateway
 * Spec:           docs/spec/06-realtime-architecture.md §4, §8
 */
import type { MatchEngine } from '@sbr/application';
import type { Namespace } from 'socket.io';

import type { LiveViews } from '../view/liveViews.js';
import type { LiveSteps } from './liveSteps.js';

// A match nobody asked for this long is dropped (a lobby poll does not count as asking).
const IDLE_MS = 5 * 60_000;
const SWEEP_EVERY_MS = 60_000;

interface ReleaseDeps {
  readonly play: Namespace;
  readonly engine: MatchEngine;
  readonly steps: LiveSteps;
  readonly views: LiveViews;
  // The store's own per-match marks.
  readonly store: { release(matchId: string): void };
}

// Wires the release and starts the sweep; the returned function stops it.
export function releaseIdleMatches(deps: ReleaseDeps, idleMs = IDLE_MS): () => void {
  const runner = deps.engine.runner;
  runner.onRelease((matchId) => {
    deps.steps.release(matchId);
    deps.views.release(matchId);
    deps.store.release(matchId);
  });
  const inRoom = (matchId: string): boolean =>
    (deps.play.adapter.rooms.get(`match:${matchId}`)?.size ?? 0) > 0;
  const timer = setInterval(() => {
    runner.sweepIdle(idleMs, inRoom);
  }, SWEEP_EVERY_MS);
  timer.unref();
  return () => {
    clearInterval(timer);
  };
}
