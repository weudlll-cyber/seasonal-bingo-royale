/**
 * @file   apps/web/src/game/useLiveMatch.ts
 * @module web/game
 * @brief  A live match on screen: the server's view, kept current over the WebSocket.
 *
 * Responsibility: load GET /matches/:code/state, then keep it current from the match room's steps
 *                 (./matchRoom), no request per step; a gap fetches only the events after the held
 *                 seq (`since`); only a (re)connect reloads all, so nothing is lost or doubled (06
 *                 §4, §5, §8). Facts a delta omits stay held. Record changes arrive as `match`;
 *                 once an announced start time has passed the summary is fetched once more (D16).
 *                 Fetches never overlap. A watching screen (out player or spectator, D24) names
 *                 the followed player; watched layouts go into the held round start, and a watched
 *                 player's taps fetch at once.
 * Depends on:     react, @sbr/contracts (mergeAnswer), ../shell/http, ./liveTypes (its types,
 *                 re-exported), ./liveView (the watch query), ./matchRoom (the WebSocket room)
 * Used by:        ./MatchScreen, ../host/HostConsole, ./HostLink, ./Lobby, ./MatchCancelled,
 *                 ./Registration, ./WaitingRoom, ./labels, ../host/HostDrawControls,
 *                 ../host/HostLobby, ../test/matchFixture; its types also ./liveView, ./matchRoom
 * Spec:           docs/spec/06-realtime-architecture.md §1, §4, §5; docs/spec/05-api-design.md §2.3
 */
import { useCallback, useEffect, useRef, useState } from 'react';

import { api, ApiError } from '../shell/http.js';
import { mergeAnswer, type LiveAnswer } from '@sbr/contracts';

import { problemText } from './labels.js';
import { watchParams } from './liveView.js';
import type { LiveState, MatchSummary } from './liveTypes.js';
import { followInRoom, watchRoom } from './matchRoom.js';

export type { LiveState, MatchSummary } from './liveTypes.js';

export function useLiveMatch(code: string): {
  readonly live: LiveState | null;
  readonly error: string | null;
  readonly reload: () => void;
  // A watching screen follows one player still in, or the top 4 again (null, D24).
  readonly follow: (name: string | null) => void;
} {
  const [live, setLive] = useState<LiveState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const held = useRef<LiveState | null>(null);
  const busy = useRef<Promise<void>>(Promise.resolve());
  // One delta fetch waiting is enough: it fetches everything since the held seq.
  const queued = useRef(false);
  const followed = useRef<string | null>(null);
  const load = useCallback(
    (full: boolean) => {
      if (!full && queued.current) return;
      queued.current = !full;
      busy.current = busy.current.then(async () => {
        if (!full) queued.current = false;
        const since = full ? 0 : (held.current?.seq ?? 0);
        const watch = watchParams(full ? null : held.current, followed.current);
        try {
          const r = await api<LiveAnswer<MatchSummary>>(
            `/matches/${code}/state?since=${String(since)}${watch}`,
          );
          const next = mergeAnswer(full ? null : held.current, r);
          held.current = next;
          setLive(next);
          setError(null);
        } catch (e) {
          // The plain sentence for the server's code, never "404 NOT_FOUND".
          setError(e instanceof ApiError ? problemText(e.code) : 'Could not load the match');
        }
      });
    },
    [code],
  );
  useEffect(() => watchRoom({ code, held, load, setLive }), [code, load]);
  useRefreshAtStartTime(live, load);
  return {
    live,
    error,
    reload: () => {
      load(true);
    },
    follow: (name) => {
      followed.current = name;
      followInRoom(code, name);
      load(false);
    },
  };
}

// At an announced start time the server's summary changes by the clock alone (the
// automatic start, or "too few at the start time", D16): ask once a second after it, so the
// screen never depends on a push it may have missed. Display only; the server decides.
function useRefreshAtStartTime(live: LiveState | null, load: (full: boolean) => void): void {
  const m = live?.match;
  const rule = m?.settings.startRule;
  const at = m?.status === 'lobby' && m.startsAt === null && rule?.kind === 'at' ? rule.at : null;
  useEffect(() => {
    if (at === null) return undefined;
    const id = window.setTimeout(
      () => {
        load(false);
      },
      Math.max(0, at - Date.now()) + 1_000,
    );
    return () => {
      window.clearTimeout(id);
    };
  }, [at, load]);
}
