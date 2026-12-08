/**
 * @file   apps/web/src/components/PlayerFigure.tsx
 * @module web
 * @brief  The player figure (kit K153) wherever a player is shown: a bust before the name, or full.
 *
 * Responsibility: the server sends each player's figure code with the player list (a member's own
 *                 code, else the kit's random figure of a stable seed); `FiguresProvider` keeps them
 *                 by the name the screens show, `PlayerBust` draws the kit's bust before a name
 *                 (decorative: the name beside it is what a screen reader hears), sized to the
 *                 row's text so a row never grows, and `PlayerFull` the whole figure where there is
 *                 room (beside the viewer's place, the winner on the result), decorative too: each
 *                 such place names the player beside it. `happy` shows the kit's laugh (the
 *                 winner). League and profile rows pass the code the server sent with the row.
 *                 Nothing for a name without a code (the seed check, a deleted player). No
 *                 motion yet: the kit's
 *                 pose stays 'default' (an animation comes later). Light and dark: the kit draws
 *                 an outline and a light rim, so the figure reads on both grounds.
 * Depends on:     react, @seasonal/kit/react (Figure), ./playerFigure.css
 * Used by:        ./RankRow, ./Podium, ./OwnerStatusPanel, ../game/WaitingRoom, ../game/WatchCards,
 *                 ../game/ResultCard, ../game/MatchScreen, ../host/HostConsole, ../host/HostLobby,
 *                 ../league/LeaderboardPage, ../league/ProfilePage
 * Spec:           kit docs/HANDBOOK.md "The player figure"; docs/concepts/arena-look.md
 */
import { Figure } from '@seasonal/kit/react';
import { createContext, useContext, useMemo, type ReactElement, type ReactNode } from 'react';

import './playerFigure.css';

const Figures = createContext<ReadonlyMap<string, string>>(new Map());

// The figure codes of a screen's players, by the name the screen shows (`accountId` in a view).
export function FiguresProvider({
  players,
  children,
}: {
  readonly players: readonly { readonly accountId: string; readonly figure?: string }[];
  readonly children: ReactNode;
}): ReactElement {
  const byName = useMemo(
    () =>
      new Map(players.flatMap((p) => (p.figure === undefined ? [] : [[p.accountId, p.figure]]))),
    [players],
  );
  return <Figures.Provider value={byName}>{children}</Figures.Provider>;
}

// The figure code of a shown name, when the screen has one.
export function useFigure(name: string): string | undefined {
  return useContext(Figures).get(name);
}

// The bust before a name in a row: as tall as the row's text, hidden from screen readers.
export function PlayerBust({
  name,
  code,
  happy = false,
}: {
  readonly name: string;
  // A code the screen has itself (a league row); else the one the match sent for `name`.
  readonly code?: string | undefined;
  readonly happy?: boolean;
}): ReactElement | null {
  const known = useFigure(name);
  const figure = code ?? known;
  if (figure === undefined) return null;
  return (
    <Figure
      code={figure}
      name={name}
      view="bust"
      size="1.25em"
      decorative
      className="player-bust"
      {...(happy ? { expression: 'laugh' as const } : {})}
    />
  );
}

// The whole figure, `size` its height. Every place that shows one has the player's name beside
// it (the status head, the result card's head), so it is decorative there too.
export function PlayerFull({
  name,
  size,
  happy = false,
}: {
  readonly name: string;
  readonly size: string;
  readonly happy?: boolean;
}): ReactElement | null {
  const figure = useFigure(name);
  if (figure === undefined) return null;
  return (
    <Figure
      code={figure}
      name={`${name}'s figure`}
      view="full"
      size={size}
      decorative
      className="player-full"
      {...(happy ? { expression: 'laugh' as const } : {})}
    />
  );
}
