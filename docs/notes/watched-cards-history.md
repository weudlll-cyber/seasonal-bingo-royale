# The watched cards: every repair of their layout

Owner decision of 2026-12-16: the layout of the four watched cards (a spectator's, and a player's who is out) is
rebuilt once at its cause, instead of being repaired again. At every window, theme and font size the sweep covers,
all of these hold at the same time:

- the four watched cards are in sight;
- a name shows at least its first 10 characters, past that the full name is the tooltip and the accessible name;
- card numbers are at least 14 px;
- no size rule of the game's own (K155: no media or container query on a width, no window measure, no fixed px for a
  size; scale only through the kit's fit, tokens and view marks; `data-sk-fit-floor` for the floor);
- nothing scrolls or is cut except ranked lists in their own box.

Where they cannot all hold at once, no exception is built: the window is measured and put to the owner
(docs/MORNING.md).

## The history

Read from the git history of `game/watch.css`, `game/wideCards.css`, `game/wideColumns.css`, `game/WatchCards.tsx`,
`game/WideArena.tsx` and the files they replaced (`dockWatch.css`, `windows.css`, `shortWindows.css`, `wideLow.css`,
`useWrappedHeads.ts`, `useCardsAcross.ts`). "Broke next" is what a later commit, sweep or check names as following
from that repair; a dash means none is recorded.

| #   | Date, commit                  | What it fixed                                                       | What it broke next                                                                  |
| --- | ----------------------------- | ------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| 0   | 11-01 `26bd4ed`               | First version: players out and spectators see the top 4 (D24)       | On phones and large fonts the cards did not fit and numbers were small              |
| 1   | 11-20 `7787d64`               | Numbers at 16 px, cells grow with the font                          | Two phone cards scroll sideways; a desktop scrollbar pushed the second card out     |
| 2   | 11-20 `dd375d4`, `45ab340`    | Cards in view on a phone, followed card in view                     | Sized from the window (`100vw`), so the box's own width was missed (repair 3)       |
| 3   | 11-20 `6a1973b`               | Phone cells from the card box (width container)                     | A container query on a size, later forbidden (repair 17)                            |
| 4   | 11-20 `2f9d9c2`               | A wrapping head no longer pushes one grid below its neighbour       | -                                                                                   |
| 5   | 11-24 `92dc660`               | Four cards whole in website mode (`dockWatch.css`)                  | A second layout beside the standalone one; replaced by repair 7                     |
| 6   | 11-27 `4b94e42`               | Scrolling watched cards became tab stops                            | Accepted a scroll box that the rule of 12-10 forbids                                |
| 7   | 11-28 `4724dd9`, `9dbc800`    | Three columns by the match's moment                                 | The sweep's findings at low windows and large fonts (repairs 8, 9)                  |
| 8   | 11-30 `ccf8704`, `51c98e7`    | Equal cards, the kit's fit; low windows' rules win again            | The fit shrank the 16 px numbers (repair 9)                                         |
| 9   | 11-30 `a9b81cf`, `cf3d6aa`    | Floors in rem; whole and readable in a low window                   | Cards wider than their half (repair 10)                                             |
| 10  | 11-30 `fb5e30e`, `ed5eab2`    | Cards keep to their half; fit at 1024x600                           | Large font on a phone: cards past the window (repair 11)                            |
| 11  | 11-30 `7d1ed7b`               | Watched cards stay inside a phone at a large font                   | -                                                                                   |
| 12  | 12-08 `9864bd8`               | Head on one line, so four cards fit at 1278x629                     | An ellipsis on the head's figures, refused by CI                                    |
| 13  | 12-08 `a0f0969`               | The head may wrap; a script measures it (`useWrappedHeads`)         | A size decided in script after the fit; removed by repair 16                        |
| 14  | 12-08 `443c76a`               | Round watched cells                                                 | The round cell reached over the next row's digits (repair 15)                       |
| 15  | 12-08 `1b704f7`               | Balls stay clear of the next row's digits                           | -                                                                                   |
| 16  | 12-08 `232bd9e`               | One scale for the wide screens                                      | Four cards 81 px taller than their column at 1278x629 (repair 17)                   |
| 17  | 12-08/09 `4c52284`, `4181c79` | No letter row, numbers at 14 px; the game's size rules go (K155)    | Cards stayed small on large windows (repair 18)                                     |
| 18  | 12-09 `18f6260`, `d5dfa53`    | The arena grows with the fit; the season mark stays in its cell     | At 1024x600 the player and spectator screens scrolled (repair 19)                   |
| 19  | 12-10 `9cb0903`, `22a7b21`    | No padding, 1 px gaps: four cards at 1278x629                       | Not closed at 1024x600; a 24 px head was refused and taken back                     |
| 20  | 12-11 `0a38eda`, `312150d`    | Four in one row where the column holds them (`useCardsAcross`)      | The script and the fit swung against each other: 49 to 82 px of scroll (repair 21)  |
| 21  | 12-11 `e795549`               | The row count as a container query                                  | A width of Bingo's own, against K155 (repair 22)                                    |
| 22  | 12-11 `f10f77f`               | The grid places the cards itself (`auto-fit`)                       | Three cards in a row and one alone (repair 26)                                      |
| 23  | 12-11 `2cde5cc`, `c73f85d`    | Head without points, "1 to go" badge; px parts as tokens            | -                                                                                   |
| 24  | 12-12 `f4075cd`               | Head on one line again, "1 to go" out of the text flow              | A card narrower than its cells at a large fit, cells over the next card (repair 25) |
| 25  | 12-12 `b629a33`, `debf052`    | A card never narrower than its cells; a readable season mark        | The mark stood against the digits on small cells (repair 29)                        |
| 26  | 12-13 `cf8ce39`, `d102444`    | The pause's recap no longer lies under the cards                    | The recap wrap spread to other screens and was reworked the same day                |
| 27  | 12-14 `9e5f565`               | Two by two or four across, never three and one (`clamp` and `calc`) | -                                                                                   |
| 28  | 12-14 `58445a0`, `881189b`    | The news column keeps its room; a name has a line of its own        | The two-line head: four cards 39 to 54 px too high at 1024x600 (Sweep of 12-16)     |
| 29  | 12-14 `85450d5`               | One place for the season mark on every small card                   | -                                                                                   |
| 30  | 12-16 `92a1f5c`               | The badge holds its hidden pattern names                            | -                                                                                   |

## The cause

Every repair moved one of four demands against the others, because the layout has no single statement of what a
watched card needs:

1. **The size of a card is written several times**: the cell (`--watch-cell`, `--cell-wide`, `--cell-type`), the
   card's width again as a formula for the column (`--watch-card-w`, `--watch-pair-w`, `--watch-quad-w`), and again
   for the grid's `auto-fit` and `clamp`.
2. **The card's width follows the column, not the other way round**: cells widen with `100cqw` inside an inline-size
   container, so the card says nothing about its own width and the column needs the formula above.
3. **The head's width is taken from the cells** (`max-width: calc(5 * cell + 1rem)`, `contain: inline-size`), so the
   name's room shrinks with the cells and needs a line of its own, which costs the height the four cards lack.
