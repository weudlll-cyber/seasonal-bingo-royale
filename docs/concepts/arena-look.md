# The arena look: "A, calm"

Owner decision of 2026-12-05. The live match gets a new look for the playfield: no framed boxes or panels, more motion, a ball machine. Branch `feat/arena-look` (draft PR, not merged until the owner has looked). The rules the screens follow are in [docs/spec/01-game-design.md](../spec/01-game-design.md) §13 ("The arena look").

## What is the kit's, what is the game's

| The kit's, unchanged                                                                                      | The game's own (owner decision of 2026-11-20: a game keeps its look on its field)        |
| --------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| Top bar, game bar, dock with chat and call slot, start card, `ResultFrame`                                | The ball machine, the ball, "Last numbers"                                               |
| Buttons and fields (`components.css`), notice strips, `ScrollBox` and its "More below" strip              | The card (round cells, coloured letters, rings, marks)                                   |
| Tokens (text, surface, accent, the four season colours, `--sk-color-on-season`), fonts, motion switch-off | Patterns list, the won pill, the large place, the standings list and the "moved up" mark |

No kit token is overridden; no kit file is touched. Text uses the kit's text tokens only. The game's own colours below are decoration, or a fill under the kit's dark `--sk-color-on-season` text; the sweep's contrast check judges them in light and dark.

## The game's colours

| Use                             | Light                 | Dark                     |
| ------------------------------- | --------------------- | ------------------------ |
| Gold (rim, funnel, base, ring)  | `#d9a441`             | `#c8963a`                |
| Glass of the globe              | white at 50 %         | white at 7 %             |
| Glass of the tube               | white at 75 %         | white at 10 %            |
| The fifth column (O), the lilac | `#d9cff2`             | `#d9cff2`                |
| Soft fill of a plain cell       | `rgb(20 23 28 / 6 %)` | `rgb(255 255 255 / 8 %)` |
| Hint ring of a drawn number     | `#0b6fa4`             | `#5cc8ff`                |

The column tones are the four season colours of the kit (B spring, I summer, N autumn, G winter) and the lilac (O). They colour the machine's balls, the "Last numbers", the card's letters and the fill of a mark.

## How it is built

- **Scope:** the class `arena-look` on the two arena roots (`WideArena`, and the stacked arena of `MatchScreen`) scopes every rule in `arenaLook.css`, `arenaCards.css` and `ballMachine.css`; the host console, the lobby and the Test a match page do not carry it and keep their look. Components shared with them (`CurrentBall`, `WideBall`, `Standings`, `TapGrid`) take the look through optional props or data attributes and render as before without them.
- **Ball machine:** `BallMachine` is decoration only (`aria-hidden`); `ArenaBall` joins it with `CurrentBall`. `drawTiming.ts` computes the animation's length (2.2 s at most, half the shortest gap between draws); `useDrawArrival` decides, on the render in which a draw arrives, whether it plays. The draw is visible to play at once: the ball, the card's ring, the announcement and the speed-window bar are not delayed.
- **Phone:** the globe and tube show in windows higher than 800 px; in lower ones only the ball stands there, so the whole card stays in view as before (playerFit). "Last numbers" keeps every draw as a child of `draw-ticker` (older ones `hidden`), as the plain ticker does.
- **Cards:** `TapGrid` marks each cell with its column's tone and, in a live card, a drawn but unmarked cell (`data-drawn`); the look is CSS on those attributes and on the card's `--cell-*` values.
- **Standings:** `useRankMoves` compares the order of two draws; `RankRow` shows the "▲". The own row has a glass background; when it scrolls out of view the kit's strip below the list shows it (a sticky row covered the rows it passed, which the sweep's axe step reports as "text covered").
- **Sweep:** the tumbling and the draw animation are declared as intended motion (owner decision of 2026-12-05) in `e2e/acceptance/kitSweep.ts`.

## Left for the owner

Listed in docs/MORNING.md: choices where the design and today's behaviour differ (the "first: <name>" text of a pattern is for screen readers only; the host console keeps the plain ball).
