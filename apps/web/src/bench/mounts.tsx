/**
 * @file   apps/web/src/bench/mounts.tsx
 * @module web/bench
 * @brief  The screen bench's mounts: one function for each screen the played match records (K319).
 *
 * Responsibility: `MOUNTS` gives, for a screen name, the element that draws it from a recording: the recording
 *                 in, the element out (the kit's `ScreenMount`). A match screen is `MatchBody` given what the
 *                 live screen was given (./shown): the live state, the followed player and the "While you
 *                 were away" summary; its view and its ball are folded from the live state as a reloaded page
 *                 folds them (`useLiveLanding`), so a recorded screen is the live one at rest. The waiting
 *                 room, the cancelled page, the arena, a spectator's arena, the arena between two rounds and the final
 *                 result are the same component with the match at a different point; the host's console (lobby,
 *                 running, result, cancelled) is `HostConsoleBody` given the same live state; the lobby is
 *                 `LobbyBody` given the list and what the session allows; "Start a match" is `StartMatchBody` given the
 *                 presets, the chosen one and the host's matches. Every screen is drawn at
 *                 rest: the recap card the recording's `state` names, and no timer turning it (./restingCard).
 * Depends on:     react, @seasonal/kit/testing (types), ../game/LobbyBody, ../game/MatchBody, ../host/HostConsole,
 *                 ../host/StartMatchBody,
 *                 ../game/AwaySummary (type), ../game/liveTypes (type), ../shell/router (type), ./restingCard
 * Used by:        ./main
 * Spec:           docs/concepts/played-match.md "The screens it records"; kit HANDBOOK "The screen bench"
 */
import type { Recording, ScreenMount } from '@seasonal/kit/testing';
import type { ReactElement } from 'react';

import type { AwayState } from '../game/AwaySummary.js';
import type { LiveState } from '../game/liveTypes.js';
import { LobbyBody, type LobbyBodyProps } from '../game/LobbyBody.js';
import { MatchBody } from '../game/MatchBody.js';
import { HostConsoleBody } from '../host/HostConsole.js';
import { StartMatchBody, type StartMatchBodyProps } from '../host/StartMatchBody.js';
import type { Route } from '../shell/router.js';
import { RestingCard } from './restingCard.js';

const nothing = (): void => undefined;

// What ./shown offers for a match screen: the props `MatchBody` was given, without its handlers.
interface MatchProps {
  readonly live: LiveState;
  readonly followed: string | null;
  readonly away: AwayState[0];
}

// A screen at rest: the recap card the recording names (the first where it names none) and no timer to turn it, which
// the live page has and a recording cannot hold (../game/Interlude).
function atRest(recording: Recording, screen: ReactElement): ReactElement {
  const card = recording.state['recapCard'];
  return (
    <RestingCard.Provider value={typeof card === 'number' ? card : 0}>
      {screen}
    </RestingCard.Provider>
  );
}

// A recording is what this game's reader wrote (./shown), checked by the kit's `parseRecording` before it gets here.
function matchScreen(recording: Recording): ReactElement {
  const { live, followed, away } = recording.props as unknown as MatchProps;
  return atRest(
    recording,
    <MatchBody live={live} followed={followed} follow={nothing} away={[away, nothing]} />,
  );
}

// The host's console is the same `live` state in another component (../host/HostConsole).
function hostScreen(recording: Recording): ReactElement {
  return atRest(
    recording,
    <HostConsoleBody live={(recording.props as unknown as { live: LiveState }).live} />,
  );
}

// The lobby is the page's own list, drawn from what it was given (../game/LobbyBody).
function lobbyScreen(recording: Recording): ReactElement {
  const props = recording.props as unknown as Omit<LobbyBodyProps, 'onJoin'>;
  return atRest(recording, <LobbyBody {...props} onJoin={nothing} />);
}

// "Start a match", drawn from the presets, the chosen one and the host's matches it was given.
function startScreen(recording: Recording): ReactElement {
  const props = recording.props as unknown as Pick<
    StartMatchBodyProps,
    'presets' | 'chosen' | 'error' | 'yours'
  >;
  return atRest(
    recording,
    <StartMatchBody
      {...props}
      onType={nothing}
      onPreset={nothing}
      onSet={nothing}
      onSubmit={nothing}
    />,
  );
}

// The route the top bar shows for a screen: the lobby, the start page, the host's console (its own route), or a match's.
export function routeOf(recording: Recording): Route {
  if (recording.screen === 'lobby') return { name: 'lobby' };
  if (recording.screen === 'start') return { name: 'hostNew' };
  const { code } = (recording.props['live'] as { match: { code: string } }).match;
  return recording.screen.startsWith('host') ? { name: 'host', code } : { name: 'match', code };
}

export const MOUNTS: Readonly<Record<string, ScreenMount<ReactElement>>> = {
  lobby: lobbyScreen,
  start: startScreen,
  waiting: matchScreen,
  cancelled: matchScreen,
  arena: matchScreen,
  spectator: matchScreen,
  interlude: matchScreen,
  result: matchScreen,
  hostLobby: hostScreen,
  host: hostScreen,
  hostResult: hostScreen,
  hostCancelled: hostScreen,
};
