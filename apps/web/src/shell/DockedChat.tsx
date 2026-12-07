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
 *                 no dock, no frame, no request (./dock.css). Over a live screen (`.fit-window`,
 *                 which never scrolls) the game area is no tab stop, so no click puts a focus
 *                 ring around the whole play area (owner finding of 2026-12-07).
 * Depends on:     react, @seasonal/kit/react (DockedScreen, WebsiteChatFrame, useScrollHint), ./router (types),
 *                 ./session, ./sharedCall, ./dock.css; the game area takes the kit's
 *                 `sk-scroll-box` sign (useScrollHint)
 * Used by:        ./AppShell
 * Spec:           docs/spec/07-integration-architecture.md §6; Seasonal Entertainment docs/EMBED.md
 */
import { DockedScreen, WebsiteChatFrame, useScrollHint } from '@seasonal/kit/react';
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactElement,
  type ReactNode,
  type RefObject,
} from 'react';

import type { Route } from './router.js';
import { useSession } from './session.js';
import { SharedCallContext } from './sharedCall.js';
import './dock.css';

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

export function DockedChat({
  place,
  children,
}: {
  readonly place: ChatPlace;
  readonly children: ReactNode;
}): ReactElement {
  // The game area scrolls where its content is taller than the strip leaves (./dock.css). The
  // kit renders it, so it is found after the render and given the kit's "More below" class; the
  // hook marks it `data-sk-more` (the layout effect runs before the hook's own effect).
  const area = useRef<HTMLElement | null>(null);
  useLayoutEffect(() => {
    area.current = document.querySelector<HTMLElement>('.sk-docked-main');
    area.current?.classList.add('sk-scroll-box');
  });
  useScrollHint(area);
  useNoStopOverFit(area);
  // The live shared call, as the dock's slot reports it; the results link back to it.
  const [call, setCall] = useState<number | null>(null);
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

// The kit makes the game area a tab stop because it may scroll. A live screen (`.fit-window`)
// never scrolls it: there it is no tab stop, so a click on an empty spot followed by a key no
// longer draws a focus ring around the whole play area (owner finding of 2026-12-07). Other
// screens keep the stop. Followed as the area's content changes.
function useNoStopOverFit(area: RefObject<HTMLElement | null>): void {
  useEffect(() => {
    const el = area.current;
    if (el === null) return undefined;
    const set = (): void => {
      el.tabIndex = el.querySelector(':scope > .fit-window') === null ? 0 : -1;
    };
    set();
    const seen = new MutationObserver(set);
    seen.observe(el, { childList: true });
    return () => {
      seen.disconnect();
    };
  }, [area]);
}
