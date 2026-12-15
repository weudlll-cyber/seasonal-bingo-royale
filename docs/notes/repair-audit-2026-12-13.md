# Repair audit of branch fix/kit-0.57.1 (2026-12-13/14)

Every place on this branch that was repaired more than once: the commits, what each tried, the real cause and the
one solution (owner rule of 2026-12-13: a repair creates no new fault, and nothing is patched on top of a patch).
Sources: `git log -p` on the files named, and the played matches of 2026-12-13 (docs/MORNING.md).

## 1. Words and columns of the wide screens (six repairs)

| Commit  | Tried                                                                                          | What it missed                                           |
| ------- | ---------------------------------------------------------------------------------------------- | -------------------------------------------------------- |
| 83b163d | `min-content` as the least of the news, console and result columns; `.note-points` whole       | grids inside the columns still said 0                    |
| 50235e3 | `.wide .rank-note` whole, rank number's least width, recap grids `min-content`; console `self` | only the recap's grids; the console's control stacks not |
| 0f592fb | the console's standings count for the fit; its buttons on one line                             | the controls' column still did not count the buttons     |
| cf8ce39 | the news column's least is its content; recap rows may wrap; abort field 26ch wide             | the wrap and the field made new faults                   |
| d102444 | wrap only for the watcher's pause; shorter placeholder                                         | the wrap still squeezes the watcher's columns (place 2)  |
| b3fcfc0 | the controls' column and its stacks `min-content`                                              | fourth place with the same cause, in a fourth rule       |

**Real cause (one).** Between a column of the wide screens and the words in it stand grids that report no least
width: `.sbr-stack` (`packages/ui/src/base.css:77`, `minmax(0, 1fr)`), the recap's grids, the kit's `.sk-result`,
and grids holding a panel with `min-width: 0`. The column's `minmax(min-content, …)` then takes a number that leaves
words out. Each repair declared `min-content` for the one grid where the fault was seen.

**One solution.** One rule in `wideColumns.css` names every grid between a wide column and its words and gives it
`minmax(min-content, 1fr)`; the four scattered declarations go.

## 2. The watcher's pause: "Top of the round" and the watched cards (four repairs)

| Commit  | Tried                                                                    | Result                                                         |
| ------- | ------------------------------------------------------------------------ | -------------------------------------------------------------- |
| 0a38eda | news column at least 26 units (`--pause-news-w`) so cards cannot take it | a fixed least, smaller than the content once rows grew         |
| 50235e3 | points never break ("1025 pts")                                          | rows became wider than the 26-unit least                       |
| cf8ce39 | column least `min-content`; recap rows may wrap                          | overlap gone; with wrap the cards' fixed maximum eats the room |
| d102444 | wrap only beside the watched cards                                       | rows on two lines, three cards in a row and one below          |

**Did 50235e3 cause the overlap?** It set it off, it is not the cause. Its points-never-break rule made the recap
rows wider than the news column's least, which was then a fixed 26 units (0a38eda); the column did not widen, so
the recap lay over the cards. cf8ce39 removed the fixed least (content is the least), which ended the overlap.

**Real cause of what is left.** The wrap lets the recap's `min-content` shrink to a name; the cards' column is
`minmax(pair, four cards)`, a fixed maximum, which a grid fills before the `fr` columns get anything. So the recap
is squeezed to two lines while the cards' column keeps room for a fourth card it does not fit.

**One solution.** Delete the wrap rule. Rows stay one line; the cards' column takes what is left (two by two); where
the three columns do not fit, the kit's fit scales down (since v0.63.0 it sees past the root's right edge).

**What building it showed.** Two more things held the overlap: the news column's `min-width` of 26 units (a floor
that lets the content run past it; now the track is `minmax(min-content, 26 units)`), and a long name, which counted
whole toward the column (now it ends in "…" after at least ten characters and counts as that).

## 3. The arena's `self: true` (four changes)

f8a5ed1 removed it (kit v0.60.3 allowed it), 96b02a6 put it back the next day: **yes, dropping `self: true` caused
the standings past the right edge** (Sweep 48934205020, the standalone screens, 29 px at 1280×720). Kit v0.63.0 sees
content past the edge of a narrower root (its BACKLOG 159), so it is removed again, at the cause, not as a patch
(kit-adoption §34). 50235e3 set `self` on the **console** for a different fault (height behind the page's padding);
it stays.

**The removal of bdcc437 was wrong** and is undone (cacbf3c): the watcher's grown pattern list scrolled the page, a
second case that `self` covers and the kit's fit does not (kit-adoption §34). The check that would have caught it
(`checkGrownPatterns` on the watcher) is in `e2e/playerFit.spec.ts` now.

## 4. Already at one solution (no change)

- **Whole rows in scrolling lists** (0a38eda, 806c64d, 2fb3d50, fa10b8c, then 83b163d): Bingo's own hook is deleted
  and the kit's `useWholeRows` does it.
- **Pattern rows' "✓ first: <name>"** (28b0443, 18f6260, 83b163d): one rule now lays a taken row out with wrapping;
  5cec0fb removed a second, conflicting declaration.
- **The watched cards' glide** (28b0443, 575c851, 8ffdaab): 8ffdaab compares places inside the box and does not
  glide when the box changes size; that is the cause.
- **Rolling points** (3792221, 83b163d): the roll is clamped between its two values.
- **The moved mark** (546f39f, d102444): every row keeps the mark's place.

## 5. Kit matters met on the way (not patched in the game)

See docs/MORNING.md "Kit findings".
