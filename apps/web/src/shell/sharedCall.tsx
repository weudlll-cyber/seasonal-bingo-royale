/**
 * @file   apps/web/src/shell/sharedCall.tsx
 * @module web/shell
 * @brief  The way to the one call the website shares with its games (kit K77).
 *
 * Responsibility: the id of the live shared call, as the dock's slot reports it (./DockedChat,
 *                 website mode only), for the screens that show a result; `ResultCallLink` links to
 *                 `/calls/<id>` with the kit's BackToCall, shown only while a call is live (owner
 *                 decision of 2026-11-27), labelled "Join the call" (`callLabel`, kit v0.58.0, K162):
 *                 the game cannot know whether the viewer came from the call (owner decision of
 *                 2026-12-07). Without a dock (standalone) there is no id and nothing shows.
 * Depends on:     react, @seasonal/kit/react (BackToCall)
 * Used by:        ./DockedChat, ../game/ArenaNotice, ../game/EndActions, ../game/WideArena,
 *                 ../host/HostConsole, ../host/WideConsole
 * Spec:           docs/spec/07-integration-architecture.md §6; website GAME-INTEGRATION.md §9
 */
import { BackToCall } from '@seasonal/kit/react';
import { createContext, useContext, type ReactElement } from 'react';

export const SharedCallContext = createContext<number | null>(null);

export function ResultCallLink({
  className,
}: {
  readonly className?: string;
}): ReactElement | null {
  const callId = useContext(SharedCallContext);
  return (
    <BackToCall
      callId={callId}
      callLabel="Join the call"
      {...(className === undefined ? {} : { className })}
    />
  );
}
