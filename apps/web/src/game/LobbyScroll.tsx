/**
 * @file   apps/web/src/game/LobbyScroll.tsx
 * @module web/game
 * @brief  The lobby's list of matches as a box that scrolls inside itself (owner decision of 2026-12-11).
 *
 * Responsibility: on a desktop the lobby is one window high: its heading stands above, and
 *                 "My matches" and the match cards below scroll in this box with the kit's "More
 *                 below" sign, ending at a whole row (the kit's ScrollBox, wholeRows), two matches
 *                 whole at least (leastRows, owner decision of 2026-12-06). The box is a tab
 *                 stop with a name, so a keyboard can scroll it (WCAG 2.1.1). On a phone the page
 *                 scrolls as before and the cards are not boxed.
 * Depends on:     react, @seasonal/kit/react (ScrollBox)
 * Used by:        ./Lobby
 * Spec:           docs/concepts/arena-look.md "The scroll rule of 2026-12-10", "The lists of 2026-12-11"
 */
import { ScrollBox } from '@seasonal/kit/react';
import { Fragment, type ReactElement, type ReactNode } from 'react';

// The kit's ScrollBox owns the hooks (the "More below" sign, the whole rows): they run when the box
// mounts, which is when the desktop view is known, after the first render. Hooks of this component
// ran at the first render, held no box and never watched it (owner answer of 2026-12-15: half-cut
// cards and no sign).
export function LobbyScroll({
  boxed,
  children,
}: {
  readonly boxed: boolean;
  readonly children: ReactNode;
}): ReactElement {
  if (!boxed) return <Fragment>{children}</Fragment>;
  return (
    <ScrollBox
      className="lobby-scroll"
      data-testid="lobby-scroll"
      aria-label="Matches"
      tabIndex={0}
      wholeRows
      leastRows={2}
    >
      {children}
    </ScrollBox>
  );
}
