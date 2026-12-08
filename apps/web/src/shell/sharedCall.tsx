/**
 * @file   apps/web/src/shell/sharedCall.tsx
 * @module web/shell
 * @brief  The way to the one call the website shares with its games (kit K77).
 *
 * Responsibility: the id of the live shared call, as the dock's slot reports it (./DockedChat,
 *                 website mode only), for the screens that show a result; `ResultCallLink` links to
 *                 `/calls/<id>` as the kit's BackToCall does (its class and test id), shown only
 *                 while a call is live (owner decision of 2026-11-27), labelled "Join the call":
 *                 the game cannot know whether the viewer came from the call (owner decision of
 *                 2026-12-07; the kit's component has no label option, kit wish in
 *                 docs/concepts/kit-adoption.md §22). Without a dock (standalone) there is no id
 *                 and nothing shows.
 * Depends on:     react
 * Used by:        ./DockedChat, ../game/ArenaNotice, ../game/EndActions, ../game/WideArena,
 *                 ../host/HostConsole, ../host/WideConsole
 * Spec:           docs/spec/07-integration-architecture.md §6; website GAME-INTEGRATION.md §9
 */
import { createContext, useContext, type ReactElement } from 'react';

export const SharedCallContext = createContext<number | null>(null);

export function ResultCallLink({
  className,
}: {
  readonly className?: string;
}): ReactElement | null {
  const callId = useContext(SharedCallContext);
  if (callId === null) return null;
  return (
    <a
      className={className ?? 'sk-bar-button'}
      href={`/calls/${String(callId)}`}
      data-testid="back-to-call"
    >
      Join the call
    </a>
  );
}
