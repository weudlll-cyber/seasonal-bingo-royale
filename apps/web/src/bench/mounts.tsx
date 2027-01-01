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
 *                 result are the same component with the match at a different point.
 * Depends on:     react, @seasonal/kit/testing (types), ../game/MatchBody, ../game/AwaySummary (type),
 *                 ../game/liveTypes (type)
 * Used by:        ./main
 * Spec:           docs/concepts/played-match.md "The screens it records"; kit HANDBOOK "The screen bench"
 */
import type { Recording, ScreenMount } from '@seasonal/kit/testing';
import type { ReactElement } from 'react';

import type { AwayState } from '../game/AwaySummary.js';
import type { LiveState } from '../game/liveTypes.js';
import { MatchBody } from '../game/MatchBody.js';

const nothing = (): void => undefined;

// What ./shown offers for a match screen: the props `MatchBody` was given, without its handlers.
interface MatchProps {
  readonly live: LiveState;
  readonly followed: string | null;
  readonly away: AwayState[0];
}

// A recording is what this game's reader wrote (./shown), checked by the kit's `parseRecording` before it gets here.
function matchScreen(recording: Recording): ReactElement {
  const { live, followed, away } = recording.props as unknown as MatchProps;
  return <MatchBody live={live} followed={followed} follow={nothing} away={[away, nothing]} />;
}

export const MOUNTS: Readonly<Record<string, ScreenMount<ReactElement>>> = {
  waiting: matchScreen,
  cancelled: matchScreen,
  arena: matchScreen,
  spectator: matchScreen,
  interlude: matchScreen,
  result: matchScreen,
};
