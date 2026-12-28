/**
 * @file   apps/web/src/components/PlayerPills.tsx
 * @module web/components
 * @brief  The joined players of an open match, as pills in a list that scrolls inside its own box.
 *
 * Responsibility: the one list of the waiting room and the host's open console. It takes the height
 *                 the screen leaves it (./playerPills.css), never grows the page, and when it holds
 *                 more than fits it scrolls in the kit's box, a half row of pills at the edge
 *                 allowed, never less than one row of them (ScrollBox leastRows). A ranked list in
 *                 the scroll rule of 2026-12-10: the only thing on these screens that may scroll.
 * Depends on:     react, @seasonal/kit/react (ScrollBox, useScrollTabStop)
 * Used by:        ../game/WaitingRoom, ../host/HostLobby
 * Spec:           docs/concepts/arena-look.md "The scroll rule of 2026-12-10"
 */
import { ScrollBox, useScrollTabStop } from '@seasonal/kit/react';
import type { ReactElement, ReactNode } from 'react';

import './playerPills.css';

export function PlayerPills({
  testId,
  children,
}: {
  readonly testId: string;
  readonly children: ReactNode;
}): ReactElement {
  // A name, and a tab stop while it scrolls (the kit's), so a keyboard can scroll it (WCAG 2.1.1).
  const stop = useScrollTabStop();
  return (
    <ScrollBox
      as="ol"
      className="waiting-players"
      data-testid={testId}
      aria-label="Players"
      boxRef={stop}
      leastRows={1}
    >
      {children}
    </ScrollBox>
  );
}
