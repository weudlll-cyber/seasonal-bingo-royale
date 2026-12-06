# The arena look: "A2"

Owner decisions of 2026-12-05 ("A, calm": no frames, more motion, a draw machine) and 2026-12-06 ("A2": the realistic machine, glossy balls everywhere, balls that drop into the card). Branch `feat/arena-look` (draft PR #93, not merged until the owner has looked). The rules the screens follow are in [docs/spec/01-game-design.md](../spec/01-game-design.md) §13 ("The arena look").

## What is the kit's, what is the game's

| The kit's, unchanged                                                                                                                        | The game's own (owner decision of 2026-11-20: a game keeps its look on its field)                   |
| ------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| Top bar, game bar, dock with chat strip and call slot, start card, `ResultFrame`                                                            | The draw machine, the glossy balls (current, last numbers, card heads), "Last numbers"              |
| Buttons and fields (`components.css`), notice strips, `ScrollBox` with its "More below" strip and, since v0.53.0, its thin scrollbar (K141) | The card (round cells, balls that drop in, rings), the patterns list, the won pill, the large place |
| Tokens (text, surface, accent, the four season colours, `--sk-color-on-season`), fonts, the motion switch-off under reduced motion          | The standings list and the golden "moved up" mark                                                   |

No kit token is overridden; no kit file is touched. Text uses the kit's text tokens only. The game's own colours below are decoration, or a fill under the kit's dark `--sk-color-on-season` text; the sweep's contrast check judges them in light and dark. **The chat strip keeps the kit's height** (owner decision of 2026-12-06): a per-game height is a kit wish collected for a later kit release; nothing of Bingo's own is built for it (docs/OPEN.md).

## The draw machine

`BallMachine` draws one SVG (viewBox 330 × 212, hidden from assistive technology; no bitmap, canvas or WebGL, no script per frame). Back to front:

| Part         | What it is                                                                                                                                                                                                                             |
| ------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Stage light  | A soft glow behind it, decoration: a blue studio glow (about `rgb(70 150 255 / 55%)`) in the dark theme, a warm white one in the light theme; an elliptical floor shadow under the base                                                |
| Stand        | A brushed-steel base (vertical gradient, light top edge), a short pillar, two arc legs outside the drum from its axle mounts down to the base                                                                                          |
| Drum         | Clear acrylic: a glassy fill (highlight at the upper left, very low opacity in dark), a thick translucent rim with a thin white edge line and two specular arcs; 13 balls in the column colours rest in its lower half and hop lightly |
| Spokes, hub  | Three clear spokes with small clamps at the rim turn once in about 9 s; the steel hub (radial gradient) does not turn                                                                                                                  |
| Outlet, tube | An outlet at the drum's lower right and a clear tube (translucent body, a bright upper edge) that curves out and slopes down to the right, on two small steel posts                                                                    |

The drum's diameter `--g` is 165 px at 1280 × 720 with the dock (the whole left column fits there), shrinks with the window's height to 80 px, and grows with it up to 208 px (times the fit's scale); the drawing is 2 g wide and 1.285 g high. On a phone it is the same drawing with `--g` = 6 rem at most, and, as before, only in windows 800 px high or more (a lower one shows the ball alone, so the whole card stays in view).

**A draw:** a small ball drops out of the outlet, rolls (rotating) down the whole tube, at its end jumps up in an arc to the current ball's place, where the real ball grows to full size with a small overshoot and a short squash and then rests. `drawTiming.ts` gives the length (2.2 s at most, half the shortest gap between draws); `useDrawArrival` decides on the render in which a draw arrives whether it plays; a new draw, the pause or the end puts the ball at its final state. The draw is visible to play at once: the ball, the card's ring, the announcement and the speed-window bar are not delayed. Under reduced motion nothing moves and the ball is in place. The speed-window bar stays under the current ball.

## The balls

One look (`glossBall.css`): the column colour with a specular highlight at the upper left, darker edges, a soft drop shadow, and a white centre disc with the letter and number in dark text; a season ball shows its name where it fits, its icon where it does not. The current ball is about 100 px at 1280 × 720, the last five numbers (newest first) about 52 px, the B I N G O heads above a card about 36 px (24 px on a phone). The machine's balls carry no text. A card's marked cell becomes such a ball without the disc, in its column's colour, and drops in from above with a small bounce in about 0.55 s; a season cell is a ball in its season colour and keeps its icon, a marked one its small dark check badge; plain cells keep the soft fill; a drawn, unmarked number keeps its ring, dot and slow pulse. Cells grow with the fit where there is room, never below the floors (numbers 16 px, cells 42 px under the chat strip on the wide page, 44 px on a phone).

## The game's colours

| Use                               | Light                  | Dark                     |
| --------------------------------- | ---------------------- | ------------------------ |
| Stage light                       | warm white at 90 %     | `rgb(70 150 255 / 55%)`  |
| Glass of the drum (highlight)     | white at 75 %          | white at 22 %            |
| Rim of the drum                   | grey at 26 %           | white at 22 %            |
| Steel                             | `#f2f5f9` to `#6f7a89` | the same                 |
| The fifth column (O), the lilac   | `#d9cff2`              | `#d9cff2`                |
| Soft fill of a plain cell         | `rgb(20 23 28 / 6 %)`  | `rgb(255 255 255 / 8 %)` |
| Hint ring of a drawn number       | `#0b6fa4`              | `#5cc8ff`                |
| Gold of "▲" and the moved-up glow | `#9a6700`              | `#ffc14d`                |

The column tones are the four season colours of the kit (B spring, I summer, N autumn, G winter) and the lilac (O).

## How it is built

- **Scope:** the class `arena-look` on the two arena roots (`WideArena`, and the stacked arena of `MatchScreen`) scopes every rule in `arenaLook.css`, `arenaCards.css`, `glossBall.css` and the machine's; the host console, the lobby and the Test a match page do not carry it and keep their look. Components shared with them (`CurrentBall`, `WideBall`, `Standings`, `TapGrid`, `CardGrid`, `PatternsPanel`) take the look through optional props or data attributes and render as before without them.
- **Machine:** `BallMachine` (SVG, `ballMachine.css` for its colours and motion); `ArenaBall` joins it with `CurrentBall`, which sits over the drawing where the small ball lands.
- **Last numbers:** `LastNumbers` keeps every draw as a child of `draw-ticker` (older ones `hidden`), as the plain ticker does.
- **Cards:** `TapGrid` and `CardGrid` mark each cell with its column's tone, its season and, in a live card, a drawn but unmarked cell (`data-drawn`); the look is CSS on those attributes and on the card's `--cell-*` values and the heads' `--letter-bg`.
- **Patterns:** `PatternsPanel` shows "first: <name>" beside a pattern once someone was first (visible, 14 px, muted); the bonus in brackets and "still open" are for screen readers. `PatternWon` says "First <pattern>! +n" when the viewer was first, else "<pattern>! +n", with the points the server awarded (the playback fold keeps them per pattern, `award`).
- **Standings:** `useRankMoves` compares the order of two draws; `RankRow` shows the golden "▲" ("moved up"); the row slides up 18 px with a golden glow of 1.2 s. The own row is not sticky: it has a glass background and, when it scrolls out of view, the kit's strip below the list shows it.
- **Sweep:** the spokes, the hopping balls, the draw, the landing ball and a mark dropping in are declared as intended motion (owner decision of 2026-12-06) in `e2e/acceptance/arenaMotion.ts`; the current ball's text follows the ball (`TEXT_SIZES`).

## Left for the owner

Listed in docs/MORNING.md (the host console keeps the plain ball).
