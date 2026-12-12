# The played match (kit K171, K172; kit v0.61.0)

The kit's proof that a game looks right is a played match: a demo match with the hard cases, watched by the owner and,
nightly, by `playMatch` (kit HANDBOOK "How we check" and "The played match"). This file holds what Bingo provides for
it.

## The demo match

`apps/server/src/dev/demoMatch.ts`, development only (`POST /api/v1/dev/demo-match`; not in the production bundle).

- A royale of its own short rules (`demoRuleset`), timed draws at the shortest interval (5.5 s) and timed pauses, so
  it runs from the start to the final result by itself (about eight minutes).
- All 30 seats taken: the caller, `dev-player-1` and 28 made-up players with names of the longest allowed length
  (24 characters, `Demo_…`). All but the caller mark by themselves.
- The caller's row is last and pinned: no number is marked for them, so untouched they score nothing, are cut in the
  first cut and watch four cards. Every card has its four season badges.
- Forced: 36 draws before the first cut (70 % stay) and a Winter shield that saves 30 places below the cut, so someone
  is saved; five patterns in the elimination; a final.
- Left to chance: whether `dev-player-1` survives the cuts.
- Made-up data only. Nothing counts for the leaderboard, nothing is listed on the website.

### The button

On a development server: sign in as the host ("Dev sign-in"), open "Test a match", press **Start the demo match**. The
match opens by itself. The production build (and so the owner's preview with `SBR_PREVIEW_PROD=1`) has no "Test a
match" page.

## Parts that move (`data-sk-motion`)

`playMatch` takes a frame sequence when a part starts to carry the attribute. It is there only while the part moves:

| Part               | Marked                            | Where              |
| ------------------ | --------------------------------- | ------------------ |
| The flying ball    | from the draw until it has landed | `ArenaBall.tsx`    |
| The drum           | while it spins fast               | `useDrumMotion.ts` |
| "Pattern won" pill | its 2.4 s                         | `PatternWon.tsx`   |
| Rain of a win      | while it falls                    | `BallRain.tsx`     |
| Speed-window bar   | from the landing for the window   | `CurrentBall.tsx`  |
| Watched cards      | while they glide to a new order   | `useGlide.ts`      |

Under reduced motion the drum and the bar are not marked, nothing glides and no rain is made. The standings' rows do
not glide; the standings' glide on screen is that of the watched cards, which follow the standings' order. The endless pulses (`look-pulse`, `look-breathe`) are
not marked: a part that is always marked never starts a new sequence. Short one-shot effects (the 0.55 s drop on a
card, the 180 ms pop) are below what `playMatch` can catch reliably and are not marked.

## Where Bingo's own parts stop shrinking or growing

Kit HANDBOOK "Where a part stops shrinking or growing": every rule that lets a part shrink or grow states where it
stops. The kit's own parts (fit 0.6 to 1.5, scaled text, header, strips) are in the kit's table. `u` is one root-font
step times the fit (`wideBase.css`). Read from the CSS on 2026-12-12; the values are not measured.

| Part (`apps/web/src/game/`)                     | Shrinks or grows                   | Stops at                                                                      |
| ----------------------------------------------- | ---------------------------------- | ----------------------------------------------------------------------------- |
| Drum, `--g` (`arenaLook.css`)                   | by the pattern count and the fit   | 4.25 u (four patterns or fewer) down to 2.5 u                                 |
| Ball beside the drum (`ballFlight.css`)         | with the column's free room        | 2.5 u up to the drum's height less 0.75 u                                     |
| Flying ball (`ballFlight.css`, `--ball-from`)   | grows from the drum ball's size    | starts at 0.12 of the big ball, ends at the big ball                          |
| "Last numbers" balls (`--last-ball`)            | with the column's width            | 1.5 times the text floor up to 2.5 u                                          |
| Own card's cells (`wideCards.css`)              | with the fit                       | never under 44 px; the number never under the text floor                      |
| Watched cards' cells (`wideCards.css`)          | with the fit; widen with the card  | the number never under the text floor, the cell never narrower than it        |
| Watched cards per row (`--watch-card-least`)    | with the column's width            | a card never narrower than its cells at the text floor; the grid at most 80 u |
| Prize rows (`wideBase.css`)                     | columns by the width               | a column at least 18 u                                                        |
| Standings panel                                 | takes the column's rest            | at least 10 u (10 rem at most); its rows keep the kit's target and scroll     |
| Season icon in a cell (`arenaCards.css`)        | with the cell                      | 0.875 rem to 1 rem                                                            |
| Season name on the drawn ball (`arenaLook.css`) | the icon stands in on a small ball | the name from 88 px of ball, text floor                                       |

**Without a stop point today** (defects of their rules, in docs/BACKLOG.md):

- A watched card's head: the name is cut with an ellipsis down to a few letters ("#2 De…").
- The "Final placement" list: `min-height: 0`, and long names push the points past its edge.
- "✓ first: <name>" beside a won pattern: the column narrows until the name breaks inside itself.
- The season badge on a watched ball: 0.32 of the cell, with no least size.

## Waits for Mini Games' first run

`e2e/play.spec.ts` with `playMatch`, the `play` script and the nightly workflow calling the kit's `play.yml@v0.61.0`
are built after Mini's first run, with what it learned (planner's note of 2026-12-12).
