/**
 * @file   apps/web/src/shell/DockedChat.tsx
 * @module web/shell
 * @brief  The website's chat docked under the game in website mode (07 §6, K18).
 *
 * Responsibility: only when the server names the website's chat (`chat` in the session answer,
 *                 website mode) and only on the lobby, a match screen (player, out player,
 *                 spectator) and the host console, the screen sits in the kit's `DockedScreen`
 *                 with the website's embed page in its dock (`WebsiteChatFrame`: sandboxed, K17;
 *                 strict-origin referrer; the game's theme): on a desktop a strip under the game,
 *                 always in sight; on a phone a bar at the bottom that opens it as a sheet. The
 *                 dock stays mounted from lobby to match to console, so the chat keeps its room
 *                 and what was typed. The dock's call slot holds the website's view of the one
 *                 shared call, shown only while it is live (kit K77, ./sharedCall). Standalone:
 *                 no dock, no frame, no request. While docked, the page's root is the kit's
 *                 `sk-docked-page`: the kit sizes the page. The game area is a tab stop only
 *                 while it scrolls (the kit, since v0.58.0, K159), so over a live screen
 *                 (`.fit-window`, which never scrolls) no click puts a focus ring around the whole
 *                 play area (owner finding of 2026-12-07).
 * Depends on:     react, @seasonal/kit/react (DockedScreen, WebsiteChatFrame), ./router (types),
 *                 ./session, ./sharedCall; the page's size and the game area's "More below" are
 *                 the kit's
 * Used by:        ./AppShell
 * Spec:           docs/spec/07-integration-architecture.md §6; Seasonal Entertainment docs/EMBED.md
 */
import { DockedScreen, WebsiteChatFrame } from '@seasonal/kit/react';
import { useLayoutEffect, useState, type ReactElement, type ReactNode } from 'react';

import type { Route } from './router.js';
import { useSession } from './session.js';
import { SharedCallContext } from './sharedCall.js';

// The screens the chat is docked under.
const CHAT_ROUTES: ReadonlySet<Route['name']> = new Set(['lobby', 'match', 'host']);

export interface ChatPlace {
  readonly path: string;
  readonly room: string;
}

// Null on screens without the chat and in standalone installs.
export function useChatPlace(route: Route): ChatPlace | null {
  const chat = useSession().session?.chat ?? null;
  return chat !== null && CHAT_ROUTES.has(route.name) ? chat : null;
}

// The kit sizes the page around the docked screen (kit v0.65.0): its root says so while it is up.
function useDockedPage(): void {
  useLayoutEffect(() => {
    const root = document.getElementById('root');
    root?.classList.add('sk-docked-page');
    return () => {
      root?.classList.remove('sk-docked-page');
    };
  }, []);
}

export function DockedChat({
  place,
  children,
}: {
  readonly place: ChatPlace;
  readonly children: ReactNode;
}): ReactElement {
  // The live shared call, as the dock's slot reports it; the results link back to it.
  const [call, setCall] = useState<number | null>(null);
  useDockedPage();
  return (
    <SharedCallContext.Provider value={call}>
      <DockedScreen
        chat={<WebsiteChatFrame room={place.room} path={place.path} />}
        bar="line"
        callId={null}
        onSharedCall={setCall}
      >
        {children}
      </DockedScreen>
    </SharedCallContext.Provider>
  );
}
