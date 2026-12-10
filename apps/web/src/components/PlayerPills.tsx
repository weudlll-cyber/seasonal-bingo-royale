/**
 * @file   apps/web/src/components/PlayerPills.tsx
 * @module web/components
 * @brief  The joined players of an open match, as pills in a list that scrolls inside its own box.
 *
 * Responsibility: the one list of the waiting room and the host's open console. It takes the height
 *                 the screen leaves it (./playerPills.css), never grows the page, and when it holds
 *                 more than fits it scrolls with the kit's "More below" sign, ending at a whole row of
 *                 pills (./useWholeRows). A ranked list in the scroll rule of 2026-12-10: the only
 *                 thing on these screens that may scroll.
 * Depends on:     react, @seasonal/kit/react (useScrollHint), ./useWholeRows
 * Used by:        ../game/WaitingRoom, ../host/HostLobby
 * Spec:           docs/concepts/arena-look.md "The scroll rule of 2026-12-10"
 */
import { useScrollHint } from '@seasonal/kit/react';
import { useRef, type ReactElement, type ReactNode } from 'react';

import './playerPills.css';
import { useWholeRows } from './useWholeRows.js';

export function PlayerPills({
  testId,
  children,
}: {
  readonly testId: string;
  readonly children: ReactNode;
}): ReactElement {
  const list = useRef<HTMLUListElement>(null);
  useScrollHint(list);
  useWholeRows(list);
  // A tab stop and a name, so a keyboard can scroll it (WCAG 2.1.1).
  return (
    <ul
      className="waiting-players sk-scroll-box"
      data-testid={testId}
      aria-label="Players"
      tabIndex={0}
      ref={list}
    >
      {children}
    </ul>
  );
}
