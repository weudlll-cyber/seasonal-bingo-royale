/**
 * @file   apps/web/src/game/LobbyScroll.tsx
 * @module web/game
 * @brief  The lobby's list of matches as a box that scrolls inside itself (owner decision of 2026-12-11).
 *
 * Responsibility: on a desktop the lobby is one window high: its heading stands above, and
 *                 "My matches" and the match cards below scroll in this box (the kit's ScrollBox; a half
 *                 row at its edge is normal), two matches
 *                 whole at least (leastRows, owner decision of 2026-12-06). The box has a name
 *                 and is a tab stop while it scrolls (the kit's), so a keyboard can scroll it (WCAG 2.1.1). On a phone the page
 *                 scrolls as before and the cards are not boxed.
 * Depends on:     react, @seasonal/kit/react (ScrollBox, useScrollTabStop)
 * Used by:        ./Lobby
 * Spec:           docs/concepts/arena-look.md "The scroll rule of 2026-12-10", "The lists of 2026-12-11"
 */
import { ScrollBox, useScrollTabStop } from '@seasonal/kit/react';
import { Fragment, type ReactElement, type ReactNode } from 'react';

// The kit's ScrollBox owns the hooks (the scroll box, the least rows): they run when the box
// mounts, which is when the desktop view is known, after the first render. Hooks of this component
// ran at the first render, held no box and never watched it (owner answer of 2026-12-15: half-cut
// cards and no sign). The tab stop is the same: a ref the box takes when it mounts, not a hook on a
// box this component holds.
export function LobbyScroll({
  boxed,
  children,
}: {
  readonly boxed: boolean;
  readonly children: ReactNode;
}): ReactElement {
  const stop = useScrollTabStop();
  if (!boxed) return <Fragment>{children}</Fragment>;
  return (
    <ScrollBox
      className="lobby-scroll"
      data-testid="lobby-scroll"
      aria-label="Matches"
      boxRef={stop}
      leastRows={2}
    >
      {children}
    </ScrollBox>
  );
}
