/**
 * @file   apps/web/src/game/LobbyScroll.tsx
 * @module web/game
 * @brief  The lobby's list of matches as a box that scrolls inside itself (owner decision of 2026-12-11).
 *
 * Responsibility: on a desktop the lobby is one window high: its heading stands above, and
 *                 "My matches" and the match cards below scroll in this box with the kit's "More
 *                 below" sign, ending at a whole row (the kit's useWholeRows). The box is a tab
 *                 stop with a name, so a keyboard can scroll it (WCAG 2.1.1). On a phone the page
 *                 scrolls as before and the cards are not boxed.
 * Depends on:     react, @seasonal/kit/react (useScrollHint, useWholeRows)
 * Used by:        ./Lobby
 * Spec:           docs/concepts/arena-look.md "The scroll rule of 2026-12-10", "The lists of 2026-12-11"
 */
import { useScrollHint, useWholeRows } from '@seasonal/kit/react';
import { Fragment, useRef, type ReactElement, type ReactNode } from 'react';

export function LobbyScroll({
  boxed,
  children,
}: {
  readonly boxed: boolean;
  readonly children: ReactNode;
}): ReactElement {
  const box = useRef<HTMLDivElement>(null);
  useScrollHint(box);
  useWholeRows(box);
  if (!boxed) return <Fragment>{children}</Fragment>;
  return (
    <div
      className="lobby-scroll sk-scroll-box"
      data-testid="lobby-scroll"
      aria-label="Matches"
      tabIndex={0}
      ref={box}
    >
      {children}
    </div>
  );
}
