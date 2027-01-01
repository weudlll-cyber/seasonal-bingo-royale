# The arena look: "A2"

Owner decisions of 2026-12-05 ("A, calm": no frames, more motion, a draw machine) and 2026-12-06 ("A2": the realistic machine, glossy balls everywhere, balls that drop into the card). On master since 2026-12-07. The rules the screens follow are in [docs/spec/01-game-design.md](../spec/01-game-design.md) §13 ("The arena look"); this page holds the look itself and the rules of the match screens' layout that are in force. What changed when is in git history.

## What is the kit's, what is the game's

| The kit's, unchanged                                                                                                                              | The game's own (owner decision of 2026-11-20: a game keeps its look on its field)                   |
| ------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| Top bar, game bar, dock with chat strip and call slot, start card, `ResultFrame`                                                                  | The draw machine, the glossy balls (current, last numbers, card heads), "Last numbers"              |
| Buttons and fields (`components.css`), notice strips, `ScrollBox` (the list scrolls in its box; the own row sticks) and its thin scrollbar (K141) | The card (round cells, balls that drop in, rings), the patterns list, the won pill, the large place |
| Tokens (text, surface, accent, the four season colours, `--sk-color-on-season`), fonts, the motion switch-off under reduced motion                | The standings list and the golden "moved up" mark                                                   |

No kit token is overridden; no kit file is touched. Text uses the kit's text tokens only. The game's own colours below are decoration, or a fill under the kit's dark `--sk-color-on-season` text; the sweep's contrast check judges them in light and dark. **The chat strip** is 150 px high at every desktop height (owner decision of 2026-12-06) and 100 px on the final result (owner decision of 2026-12-07), both through the kit's `--sk-dock-strip-height` (100 to 190 px allowed, `shell/shell.css`).

## The draw machine

**How it moves (owner decision of 2026-12-07).** The drum turns all the time: calmly between draws (one turn in about 9 s) and clearly faster, winding up over about a second, from 1.5 s before a timed draw, while a drawn ball leaves the outlet, and in the last second of the speed window (where the host's next draw comes after it; the host's own time is not known ahead). Its 18 balls are a small 2D simulation (`drumSim.ts`: gravity, collisions with each other, the hub and the wall; the wall drags them along and the three spokes lift them like paddles), stepped in one `requestAnimationFrame` loop per machine (`useDrumMotion.ts`) that writes the balls' centres and the spokes' turn into the SVG, so they are carried up and tumble back down; every screen starts the same. The drawn ball still drops, rolls down the tube and flies as before (CSS, `drawTiming.ts` unchanged). Under reduced motion the drum turns at a third of its calm speed and the balls rest. The loop stops when the machine is off screen or the tab is hidden. The drum is turned by time, which no recording pins, so its SVG carries the kit's `data-sk-volatile`: the kit's `capture` paints it over and the screen bench (`apps/web/src/bench`) compares the rest of the screen pixel for pixel.

`BallMachine` draws one SVG (viewBox 330 × 212, hidden from assistive technology; no bitmap, canvas or WebGL). Back to front:

| Part         | What it is                                                                                                                                                                                                                            |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Stage light  | A soft glow behind it, decoration: a blue studio glow (about `rgb(70 150 255 / 55%)`) in the dark theme, a warm white one in the light theme; an elliptical floor shadow under the base                                               |
| Stand        | A brushed-steel base (vertical gradient, light top edge), a short pillar, two arc legs outside the drum from its axle mounts down to the base                                                                                         |
| Drum         | Clear acrylic: a glassy fill (highlight at the upper left, very low opacity in dark), a thick translucent rim with a thin white edge line and two specular arcs; 18 balls in the column colours that the turning drum tumbles (below) |
| Spokes, hub  | Three clear spokes with small clamps at the rim turn with the drum; the steel hub (radial gradient) does not turn                                                                                                                     |
| Outlet, tube | An outlet at the drum's lower right and a clear tube (translucent body, a bright upper edge) that curves out and slopes down to the right, on two small steel posts                                                                   |

The drum's diameter `--g` (`game/arenaLook.css`) is 4.25 units with four patterns or fewer, 3.75 with five, and 1.25 less for each pattern beyond five, 2.5 at least; a unit is one root-font step times the fit's scale (`--u`, `game/wideBase.css`). The drawing is 2 g wide and 1.285 g high. A larger drum made the left column too tall for the owner's window (1280 × 630 at a pixel ratio of 1.5): five units lowered the fit to 0.6 in round 2, and four units with five patterns left the root 31 px over in two runs of four, so the rule keeps a margin. A phone shows the ball without the drum, so the whole card stays in view.

**A draw:** the drawn ball drops out of the outlet, rolls (rotating) down the whole tube and arrives in the current ball's place at full size, with a small overshoot and a short squash, and then rests. `drawTiming.ts` gives the length (2.2 s at most, half the shortest gap between draws); `useDrawArrival` decides on the render in which a draw arrives whether it plays; a new draw, the pause or the end puts the ball at its final state. The draw is visible to play at once: the ball, the card's ring, the announcement and the speed-window bar are not delayed. Under reduced motion nothing moves and the ball is in place. The speed-window bar stays under the current ball.

**One ball all the way.** The drawn ball is the real ball (`CurrentBall`) from the outlet on: it leaves the drum at the drum balls' size (`--ball-from`, 0.12 of the big ball), grows along the tube and arrives in its place at full size (`ballFlight.css`, keyframes `ball-fly`). Only `transform` and `opacity` move, on an element whose layout box is its place, so no box changes and no refit starts. Reduced motion: the ball is in place.

**Last numbers** holds five places from the first draw: `LastNumbers` draws five outlines (`last-places`, `aria-hidden`, a layer under the ticker, not children of it: the play-throughs count the ticker's children) and the ticker lies over them in the same five columns, so the row's size never changes while it fills. Not on a phone, where the balls are tags that wrap. A number is in the row at the moment it leaves the big spot: while the next ball is on its way the row also shows its own newest (`LastNumbers` `onTheWay`), and the draw on its way is never in the row (01 §6).

## The balls

One look (`glossBall.css`): the column colour with a specular highlight at the upper left, darker edges, a soft drop shadow, and a white centre disc with the letter and number in dark text; a season ball shows its name where it fits, its icon where it does not. The current ball is about 100 px at 1280 × 720, the last five numbers (newest first) about 52 px, the B I N G O heads above a card about 36 px (24 px on a phone). The machine's balls carry no text. A card's marked cell becomes such a ball without the disc, in its column's colour, and drops in from above with a small bounce in about 0.55 s; every cell follows the one rule below ("The cell rule"); plain cells keep the soft fill; a drawn, unmarked number keeps its ring, dot and slow pulse. Cells grow with the fit where there is room, never below the floors (numbers at the kit's text floor, 14 px at the normal root; cells at the kit's 44 px target).

Since kit v0.55.0 (K146, 2026-12-07) the current ball and the last numbers are the kit's glossy ball (`sk-ball`, face "tone": the label on the colour; the colour `--sk-ball-tone`, Bingo's former `--tone`; the last numbers on the kit's medium size token, the current ball at the machine's size). The marked cell and the B I N G O heads keep the same shading in Bingo's `glossBall.css`. The look did not change (sk-compare, 2026-12-07).

## The game's colours

| Use                               | Light                  | Dark                     |
| --------------------------------- | ---------------------- | ------------------------ |
| Stage light                       | warm white at 90 %     | `rgb(70 150 255 / 55%)`  |
| Glass of the drum (highlight)     | white at 75 %          | white at 22 %            |
| Rim of the drum                   | grey at 26 %           | white at 22 %            |
| Steel                             | `#f2f5f9` to `#6f7a89` | the same                 |
| The fifth column (O), the violet  | `#9a7fd1`              | `#9a7fd1`                |
| Soft fill of a plain cell         | `rgb(20 23 28 / 6 %)`  | `rgb(255 255 255 / 8 %)` |
| Hint ring of a drawn number       | `#9a6700` (golden)     | `#ffc14d`                |
| Gold of "▲" and the moved-up glow | `#9a6700`              | `#ffc14d`                |

The column tones are the four season colours of the kit (B spring, I summer, N autumn, G winter) and a strong violet (O, `#9a7fd1`, dark text 5.6:1).

## How it is built

- **Scope:** the class `arena-look` on the two arena roots (`WideArena`, and the stacked `Arena` of `MatchBody`) scopes every rule in `arenaLook.css`, `arenaCards.css`, `glossBall.css` and the machine's; the wide host console during a running match carries it too (owner decision of 2026-12-06: no panels, the machine with the current ball, the speed-window bar and the last numbers on the left, Draw next, the host/timed switch and Abort in the middle, the dense standings on the right). Components shared with other screens (`CurrentBall`, `WideBall`, `Standings`, `TapGrid`, `CardGrid`, `PatternsPanel`) take the look through optional props or data attributes and render as before without them.
- **Machine:** `BallMachine` (SVG, `ballMachineArt.css` for its colours, `ballMachine.css` for its size and the draw; the drum's motion is `drumSim.ts` and `useDrumMotion.ts`); `ArenaBall` joins it with `CurrentBall`, which sits over the drawing in the ball's place.
- **Last numbers:** `LastNumbers` keeps every draw as a child of `draw-ticker` (older ones `hidden`), as the plain ticker does.
- **Cards:** `TapGrid` and `CardGrid` mark each cell with its column's tone, its season and, in a live card, a drawn but unmarked cell (`data-drawn`); the look is CSS on those attributes and on the card's `--cell-*` values and the heads' `--letter-bg`.
- **Patterns:** `PatternsPanel` shows "first: <name>" beside a pattern once someone was first (visible, 14 px, muted); the bonus in brackets and "still open" are for screen readers. `PatternWon` says "First <pattern>! +n" when the viewer was first, else "<pattern>! +n", with the points the server awarded (the playback fold keeps them per pattern, `award`).
- **Standings:** `useRankMoves` compares the order of two draws; `PlayerRanking` (the kit's `Ranking`) shows the golden "▲" ("moved up"); the row slides up 18 px with a golden glow of 1.2 s, above the rows it passes and on an opaque background (`--look-slide`: the glow's amber mixed into the kit's surface) that stays whole for the slide and fades with the glow, so no row shows through another while one moves (owner answer of 2026-12-15; `arenaStatus.css`, `slideRows.test.ts`). The own row stays pinned at the box's edge while the list scrolls (the kit's `data-sk-own`; DECISIONS 2026-12-24).
- **Sweep:** the turning spokes and tumbling balls (2026-12-07), the draw, the landing ball, a mark dropping in and the four ideas below are declared as intended motion (owner decision of 2026-12-06) in `e2e/acceptance/arenaMotion.ts`; the current ball's text follows the ball (`TEXT_SIZES`).
- **Files:** `ballMachine.css` (size and motion) with `ballMachineArt.css` (colours), `arenaLook.css` (tones, machine size, ball text, last numbers) with `arenaStatus.css` (patterns, pill, place, standings), `arenaTogo.css`, `arenaRain.css`; none over 300 lines.

## No frames on any screen

Owner decision of 2026-12-06: no Bingo screen draws a border, a panel surface or a box shadow around its own parts: the lobby with My matches, registration and the waiting room, the round, the pause, the end of a match outside the kit's result frame, the host console, the new-match form, the leaderboard, the account and admin pages, Test a match and Verify. `src/frameless.css` makes the kit's `.sk-panel` a layout box only (none of the kit's own parts uses it); the pages drop their own boxes at the source (admin match, seasons overview, league stats, the cut screen, the create-form steps). Parts are told apart by space, the small uppercase caption or a thin line (lobby entries, admin matches, the create form's steps).

**What stays framed, and whose it is:** the kit's header and game bar, the dock with its chat and call slot, StartCard and ResultFrame (kit parts); the controls (fields, buttons, the segmented switch, chips, the start tiles that show their selection by a border, the "out" badge); the alert strips (`.notice-strip`, the kit's `Banner`) and the floating popover of the log link (it needs a surface to read over the page); the player's own bingo card (`.live-card`, a card, not a frame). A kit wish candidate: a frameless variant of `.sk-panel` (`--bare`), so a game need not strip it. Delivered in kit v0.55.0 (K149, 2026-12-07): every Bingo panel is `sk-panel sk-panel--bare` (the notice strip keeps the kit's panel), and `frameless.css` keeps only the focus rule of a scrolling region. The caption is the kit's `sk-caption` since then (K147).

## The type scale and the spacing

Defined once in `src/typeScale.css` (Bingo's own rem values; no kit token is overridden; the 32 px font setting still scales them):

| Role                     | Size                                         | Notes                                                                |
| ------------------------ | -------------------------------------------- | -------------------------------------------------------------------- |
| Page title (h1)          | 24-28 px, bold                               | 1.4 times the kit's lead size (`--sbr-fs-title`), smaller on a phone |
| Section heading (h2, h3) | 18 px, bold                                  | lobby entry titles, "My matches", the pause's heading                |
| Caption                  | 14 px, bold, uppercase, letter-spaced, muted | over a part of a screen (Standings, Patterns this round)             |
| Body                     | 16 px                                        |                                                                      |
| Secondary text           | 15 px, muted                                 | `.sbr-muted`, `small`                                                |

Line spacing: body 1.4, headings 1.2; lists have no extra margins; rows 2-6 px apart, sections 12-20 px (16 px). Dense lists use the kit's dense-list rule: rows 24 px high, 2 px apart (the standings in the round, the pause and the host console; My matches in the lobby; every `.rank-list`, the leaderboard table and the cut's names in the pause, owner decision of 2026-12-06). The lobby is a plain page: every entry is in it, the docked main scrolls it as a whole, no inner box of entries scrolls. The scale applies to the leaderboard, the account and every admin page through `typeScale.css`; the sweep knows it as intended text sizes (`TEXT_SIZES`). The current ball is the larger of the machine's size and the column's: 100 px at 1280 × 720 (measured), 68 px at 1278 × 629. Sizes that come from the kit and are left as they are: the header, game bar, dock, StartCard and ResultFrame texts, the buttons' and fields' own text, and the arena's fit sizes where `--sk-fit-font-size-*` scale the cards and numbers (the current ball and card numbers keep their own sizes).

## The four ideas (owner decision of 2026-12-06)

- **One to go:** the server says which cells would complete a pattern of this round (`ownOneToGo` in the live view and in the player's own frame, built from the domain's `oneToGoCells`; the screen computes nothing). Those open cells wear a thin golden ring (a shape, not colour alone) and breathe with a slow glow; the pattern's line pulses once and says "one to go" to a screen reader. Own card only. Under reduced motion the ring stays, nothing moves.
- **Points count up:** `CountUp` rolls the place line's points and the standings rows' points to the new value in 0.6 s; a screen reader gets only the final value (the moving digits are hidden from it); off under reduced motion. The final value stands unseen in the same place, so the number has its final width from the first frame: the kit's fit runs when the points gain a digit, and measured mid-roll it chose a scale that the finished rows did not fit (the standings ran up to 18 px past the arena, played match of 2026-12-14).
- **Machine urgency:** in the last second of the speed window the drum winds up (since 2026-12-07; before, the spokes whirled twice) and the speed-window bar turns slightly red (the red is mixed from the bar's orange and the kit's danger colour); purely visual, timing and scoring untouched; off under reduced motion.
- **Ball rain:** when the player wins the full card (classic) or the final (royale), 14 small glossy balls in the column colours fall over the cards for about two seconds, once per win; `pointer-events: none`, clipped to the cards' box so the chat is never covered, hidden from screen readers, not made under reduced motion.

## The cell rule (owner decision of 2026-12-06)

One rule for every card cell, a season cell included:

| State             | Look                                                                                                                           |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| Not drawn         | A plain grey cell. A season cell shows its season icon and a thin ring in its season colour, but is grey.                      |
| Drawn, not marked | The grey cell with the golden pulsing ring and its dot (a shape and a motion, never colour alone).                             |
| Marked            | A glossy ball in its tone (the column's, or a season cell's own season colour) with a small dark check badge at the top right. |

A marked season cell draws its icon as the one-colour silhouette (the kit's `data-sk-mono`) in the dark ink, 14 px at least (16 px where the cell has room), under the number; the check badge (16 px) sits at the corner and covers neither the number nor the icon. The dark ink has at least 5:1 on all four season colours and the violet, in both themes (there is no ball dark enough to need white). Screen readers keep reading the season with the cell (the icon is a named image). The hint ring is golden (`--look-hint`); the one-to-go ring is the same gold but an outline outside the cell that breathes, so the two stay apart.

**The season mark on a small read-only card's ball** (`components/SeasonShape.tsx`, `game/arenaCards.css`, `game/wideCards.css`) is 0.32 of the cell (phone 0.28), a solid one-colour shape on the season's colour: Spring four petals, Summer a sun, Autumn a leaf, Winter a snowflake of three bars. Its centre is the ring's 45 degree point pushed 0.07 of a cell outward, into the empty corner of the square cell, so it stands over no digit; size and offset are shares of the cell, never of the window. This is the one placement on every small card: the watched, the followed and the phone's and the result's cards. `e2e/seasonIcons.spec.ts` measures the badge against the digits' ink and lets it stand 0.08 of the cell past the cell's top and right only. The own card keeps its icon under the number and its check badge in the corner.

## The ball beside the drawing (owner decision of 2026-12-06)

On a wide page the current ball stands in the free room right of the draw machine's drawing, inside the left column, as large as that room allows (the room's width and the drawing's height; never over the card, which is the next column): about 100 px or more at 1280 × 720. Fairness and timing are unchanged (the ball is in the page, with its number, from the draw's arrival); reduced motion puts it in place. The drum is smaller for each pattern beyond five (`--patterns`) so the left column never scrolls. Files: `ballFlight.css`, `ArenaBall.tsx` (`beside`).

Since 2026-12-07 "Last numbers" stand in that room too, under the ball (beside the drum, no longer under the machine): five small balls across the room under their caption, a row of fixed height that reaches one row below the drawing, so the ball keeps the drawing's height. The drawing is never wider than the column less 204 px, the room five small balls need. The "Speed window" line stays under the machine. The host console has the same left column (the machine, "Last numbers", "Patterns reached"); its middle column holds only the draw controls and abort.

## The match log dialog

"Whole match log" is a real dialog (`role="dialog"`, `aria-modal`) rendered into the page's body so no layout box can shrink it: its own surface and border, the page dimmed behind it by the kit's scrim, a heading, Close at its top right, focus moved into it and back to the link on close, Escape closes it. The same on the player's and the host's page.

## The speed window

- **It opens at the landing.** The server's window is [draw + landing, draw + landing + window], landing = `landingMs` (`packages/contracts/src/config/drawTiming.ts`, shared by the server and the screens); a tap before the landing counts as one at the landing; the missed-number delay, the window's close and the next draw count from the landing too. On the screens the newest draw rides on the ball at once and reaches the cards (ring, glow, tap), "Last numbers", the standings and the screen reader at the landing (`useLanding`); the bar appears at the landing and runs the whole window, ±100 ms.
- **The bar is mounted once per draw** (its key is the draw itself), and everything counts from the moment the step's frame arrived (`useStartedAt`: the draw's new CSS animations on the document timeline get the arrival as their start time), so a late render shows them where they should already be. `e2e/speedWindowBar.spec.ts` checks 20 consecutive draws: one bar per draw, the landing 2.2 s after the step arrived, the run 3 s, each within 100 ms.
- **A late update:** each draw's update carries the server's draw time and landing time (`drawn: { at, landsAt }`); the page counts the bar from the server's landing, corrected by the clock offset (the kit's `clockOffset`), so an update 300 ms late gets a bar 300 ms shorter that ends where the server's window ends. The seed check uses the same timing values as a live match.
- **The line under the machine** reads "Speed window: N s from when the ball lands", with the match's own window.
- **The drum keeps turning**: a long frame is stepped in pieces up to a quarter second (`drumSim.ts`), the log is folded once per update, and the card glide measures only when the order or the size changes.

## What the match screens show

- **Patterns this round** (player and spectator): an open pattern shows a small muted "+50 % first" beside its points; a taken one a small grey check and "first: <name>" with no bonus hint; the viewer's own won patterns keep the filled circle with the check. Screen readers hear the whole sentence.
- **Patterns reached** (host console): one row per active pattern with its name and points; a reached one also "first: <name> · draw <n> (<ball>)" and "+N more" for the others who reached it; the open ones muted below; a newly reached row glows briefly (not under reduced motion). Long names wrap.
- **Focus rings** show only for keyboard focus and only on the focused control: a click on an empty spot of the play area no longer draws a ring around it after a key press, and a clicked standings name has no ring.
- **"Tap not accepted".** A cell already on its way to the server is not sent a second time (a held Space key or a double tap), and a refusal for a cell that is already marked reads "<ball> is already marked".
- **Check badges** never cover a number (`e2e/seasonIcons.spec.ts`). **Marked balls** on the small cards are round (1:1), never ovals. A marked cell's check is a white disc with a dark check and a thin dark rim.
- **"Join the call"** stands in place of the kit's "Back to the call", only while a shared call is live.
- **The final result page** has no frame (the kit's `<ResultFrame frameless />`) and one list with thin dividers; places 1 to 3 are normal rows with a small glossy gold, silver or bronze medal before the name. The buttons keep their own width, 44 px high, in a row with a small gap, in the order Back to the lobby (primary), Join the call, Verify this match; the row wraps as a row, never one full-width stack, and stands in the right column on a wide page. On a phone the own place and, if the player was still in at the end, the own cards stand above the final placement (`MatchBody.tsx` `OwnResult`); a player who was out sees their place there and the watched cards stay under the list.
- **The result card.** Its heading names whose card and which round it is: "Your card · final" for a finalist, "Your card · round N · out in cut C" for a player out, who sees the card as it was at the end of their last round (its own draws, not the final's). A small "Winner's card" button shows the winner's final card and back; a spectator sees the winner's card with its heading. The server sends the winner's card to every viewer once the match is over.
- **A ranked row on a wide page never wraps**: the rank's column is 2.4 of its own type, the points are level with the rank, the name keeps its whole width (never cut, ellipsised or broken); phones keep the wrap. Checked in `e2e/playColumns.spec.ts` for player, spectator and host at every stage, in both themes.
- **A name is never broken inside** in the standings (no hyphen break, no ellipsis): it moves to the next line as a whole. The recap keeps at least 11 characters of a name, then an ellipsis with the whole name in `title` (never fewer than 10 characters in sight, owner rule of 2026-12-14).
- **The own row's note** ("out in cut 1 · 0 pts") sits in the row itself, on one line.

## The player figure (decision of 2026-12-08)

Every player has the kit's figure (kit v0.57.0, K153; spec D69):

- **Busts before names** in every dense row: the standings, the final placement, the podium, the recap's "Top of the round", the watched cards' heads, the waiting room, the host lobby's list, the leaderboard and the profile. The bust is the row text's height (1.25em, pulled into the line with a negative margin), so no row grows; the no-scroll and top-3 checks stay as they were.
- **Full figures** beside the viewer's own place in the player status, and for the winner on the final result card, laughing (the kit's "laugh"). The winner's bust in the final placement and on the podium laughs too.
- **Decorative** wherever the name stands beside it (every place today): a screen reader hears the name, not the figure. A figure alone would carry "<name>'s figure".
- **No motion yet**; the kit draws an outline and a light rim, so a figure reads on light and dark grounds.
- **Not shown:** "My matches" lists matches, not player names, so it has no figure; the seed check's bots have no figure codes (nothing is sent), so the seed check shows none.

## The kit's fit and switch points only (K155 of 2026-12-08)

Kit rule K155 (owner decision of 2026-12-08): a game has no rule of its own for a particular window size or text size. It may use only the kit's shared switch points and the kit's two choices (`foldBelow`, `--sk-dock-strip-height`). Where a game rule mirrors a kit switch point, the game uses the kit's own mechanism, not a copy.

**The fit.** The wide match screens (`WideArena.tsx`, `WideConsole.tsx`) use the kit's `useFitScale('bingo', signature, self, { afterFonts: true })`: the kit shrinks the screen's `[data-sk-fit-fixed]` columns until they fit (height and width, the tighter axis; from the kit's 0.6 up to 1.5 where there is room since v0.58.0, K158; the arena grows like the console since 2026-12-09) and sets `--fit` and `data-sk-fit-scale`. `--u` is `--fit` times 1 rem (`apps/web/src/game/wideBase.css`); every box without text is a fixed number of units, as before (the kit's spacing steps 0.5, 1, 1.5, 2.5 u, the gap 0.25 u, the ball 5.5 u, the drum as above, "Last numbers" 2.5 u at most, the own cell 3.25 u, a watched cell 1.6 u, the B I N G O balls 2.25 u, rows 1.5 u, the tick 1.125 u, the host's draw button 4 u). The text takes the kit's `--sk-fit-font-size-*` tokens and floors.

**The one layout switch.** The kit's `useDockView()` marks the root itself while a component reads it (`<html data-sk-view>`: `desktop` from 900 px wide in landscape, else `phone`; kit v0.58.0, K164; `AppShell.tsx` reads it, Bingo sets no mark of its own). The match screens, the lobby and the seasons overview choose their layout from the same hook; every stylesheet switch is a selector on `:root[data-sk-view='phone']` or `:root[data-sk-view='desktop']`. A large font does not turn a desktop into the stacked layout: the kit's fit makes the room.

**Card numbers.** Every card number, the own card's and the watched cards' alike, follows the kit's text floor (`--sk-floor-text`, 14 px at the normal root; owner decision of 2026-12-08). It is a floor only: numbers stay larger wherever there is room. The owner decision of 2026-11-20 (16 px for the own card) is replaced.

**A cell is never smaller than its number** (unchanged): the number's type is the cell's room less the ball's 2 px ring over its share (1.45 on a watched card, 2.2 on the own and the followed card), between the kit's text floor and its token; the cell is the largest of its room, the kit's 44 px target (no 42 px cells under the chat strip any more; K18's 42 px was a game rule) and the number's share plus the ring.

**Phones.** The own card's cell is 2.2 of the kit's lead size, never under the kit's 44 px target, its number the cell over 2.4, never under the kit's text floor; a followed card the same; the four watched cards two by two, 1.75 rem with the body size, the name on a line of its own. Where five cells are wider than the card (a 32 px root font on a 320 px phone) they share the card's width (`apps/web/src/game/liveCard.css`; sweep of 2026-12-16). No window or box measure.

**The round's columns** (`apps/web/src/game/wideColumns.css`): no column has a size of the game's own; each is a share of the free room above a least width that comes from its content. The round: side, cards and standings share 0.8 / 1.6 / 1; the side and the standings are never narrower than their `min-content` (the standings' rows are one line: `minmax(max-content, 1fr)` on the arena); the cards' column is never narrower than its cards: `--own-card-w` (five cells, each at least the kit's 44 px target, plus padding and gaps), `--follow-card-w` (a followed card) or `--watch-pair-w` (two watched cards and the gap). The pause and the result keep a zero least width in the side column (the patterns line hides itself where it does not fit), except the result's three buttons, which stand in one row of their full width. An explicit calc for the cards, because `min-content` and `auto` see no content inside the contained `.arena-cards` and gave a 0 px column. The host's console keeps shares (`minmax(0, …)`).

**The fit and a draw.** The arena's and the console's fit signature (`game/fitSignature.ts`) reads the landed
view, not the server's seq: a draw arrives one flight before its ball lands, and the refit it caused (the kit's
fit costs about 300 ms of style work in a production build at 1280x630, 1.5 pixel ratio) froze the drum and the
rolling ball at the start of every draw. The draws count only up to the five of "Last numbers", where the row
stops changing the layout.

**What a draw may not change.** Between two signatures nothing refits: the kit fits again when its box changes size,
not when content inside it grows. So a part that a draw can widen holds its width beforehand (played match of
2026-12-14, the standings ran up to 18 px past the arena): a rolling number stands as wide as its final value
(`CountUp`); and in the standings, where only the top rows and the own one are listed, the names' and points' least
widths come from all players (`Standings.tsx` `rowFloors`), because which of them are listed changes and the font's
digits are not one width. What comes and cannot be given room beforehand is named in the signature instead: a
pattern's first completion (its "first" line can wrap), and in the console whether the recap is there (the wait for
the next round can stand before it).

## Watched cards

The four watched cards (a spectator's and a player's who is out):

- **No B I N G O row** on a watched card; its balls carry the column colours (`CardGrid` `letters`, `game/WatchCards.tsx`). The own card keeps its row. Every card number, watched or own, follows the kit's text floor (`--sk-floor-text`, 14 px at the normal root); it is a floor only, and a cell is never smaller than its number.
- **Four cards on every screen**, a phone too (the two-card phone view is gone). On a computer window all four stand
  in sight without scrolling; on a phone the spectator's page may scroll to reach them (owner decision of 2026-12-16).
- **Two pairs that wrap as units** (`WatchCards.tsx`, `watch.css` `.watch-grid`, `.watch-pair`): four across where
  the column holds them, else two by two. No formula says a card's width: the card is as wide as its cells or its
  head, whichever is more, and the column of the wide screens reads it (`wideColumns.css`,
  `minmax(min-content, max-content)`; that one box does not contain its width). No container query, window
  measure or fixed width.
- **The head holds the place and the name** (owner decision of 2026-12-16), on one line where the column has the
  room, and wraps only in a column too narrow for it, instead of widening its card past the screen; on a phone it
  is two lines. The name keeps the room of the first ten characters of every shown name, so the four cards are one
  size, and ends in an ellipsis past it (the whole name in its tooltip and its text).
- **"1 to go" is a large "1" in the card's free centre cell** in place of its star, at every window (owner
  decisions of 2026-12-16 and 2026-12-17; the words are wider than the cell). "1 to go" and the pattern names are
  its hint and accessible name. A card with nothing to say, and every card once a round is over, shows the star.
- **Between rounds the cards' column takes its width first** (owner decision of 2026-12-17, `wideColumns.css`): the
  four stand two by two, the column as wide as two cards with one-line heads where the screen has the room, and
  "Top of the round" takes the rest, never under ten characters of a name. Four across is the running round's.
- **Cells** are square; rows and columns touch. On a wide page they are the watched room on the fit's scale; on a
  phone they give way down to 1.45 times the text floor, two digits at the floor.
- **The head of a watched card** leaves 0.07 of a cell free over the first row: the room a season mark stands
  above its cell. Every row's mark is placed alike. Every place number keeps the width of "#4", so the four heads wrap
  alike.
- **Watched cards** follow the standings order (#1 #2 on top, #3 #4 below) and fade in at their new place in about 400 ms when two swap; no fade under reduced motion. A card never travels: two that swap would cross, and a figure lay over the neighbour's name for part of the move (played match of 2026-12-22, 390x844; owner order of the same day). Places are measured inside the cards' box, and nothing settles when the box changed its size: at a round's end the column takes a new shape in the same step as the ranks (cards gliding from their old places once flew over each other and over the final's announcement, played match of 2026-12-13).

## The scroll rule of 2026-12-10

**The rule.** Only a ranked list may scroll inside its own box, in the kit's scroll box: the standings,
the final placement, the match log, the open match's list of players and the lobby's list of matches. Nothing
else scrolls and nothing is cut: not the watched cards, not a middle box, not a row of controls, not a text.
A list scrolls in its box and a half row at its edge is normal (kit v0.68.0, K262, owner rules of 2026-12-24); the
list keeps three rows and the own row at least (the kit's `leastRows`, `usePlacingsFloor`). The four watched cards stay in sight (decision of 2026-11-28). Room
is found by distributing it (columns from their content, the kit's fit, tokens), never by a scrolling box or a
size rule of the game's own (K155), and never under the 14 px text floor or the 1.45 cell ratio.

**How it is checked.** `e2e/acceptance/noScroll.ts` lists, on the page as it stands, every box that scrolls and
is no declared ranked list, the page itself, every text or control that an ancestor clips (a font box may
stand over a tight line box by 12 % of its height, a control by 1 px), and the drum over "Last numbers";
`e2e/ownerView.spec.ts` plays complete matches with bots and runs it in every phase, as player (in), player
out, spectator and host, at the owner's view (the preview page with its bar, device pixel ratio 1.5, 1280x630
and 1279x663) and at 1024x600, 1280x720, 1366x768 and 1920x950 (docs/HOW-TO-CHECK.md "The owner's view").

Two lists beyond the ranked ones scroll in their own box, in the kit's scroll box: the lobby's list of matches (`LobbyScroll.tsx`) and the waiting room's list of players (`.waiting-players`); both are declared in `e2e/acceptance/noScroll.ts` (`RANKED_LISTS`); on a phone the page scrolls as before.

## What the owner accepted in the sweep (decisions of 2026-11-30)

The sweep (docs/HOW-TO-CHECK.md "The sweep") lets these stand; each is declared where the sweep reads it
(`e2e/acceptance/kitSweep.ts`) or is the kit's:

- The own card's cells are 44 px on a phone; at 320x568 the page may scroll for the card's last row.
- In website mode on a phone the play area may scroll because of the chat strip, which stays as it is.
- "Draw next" stays as it is at a 32 px root font.
- The development badge may lie over the test page's text (a development build only; declared in `kitSweep.ts`).
- Under the header's open menu and the chat bar the page counts as covered (the kit's `css/header.css`,
  `css/dock.css`; `menuOverPage` in `kitSweep.ts`); one result line under the chat dock at 641x844 and 32 px is the
  kit's.

## Where a part stops shrinking or growing

Kit HANDBOOK "Where a part stops shrinking or growing": every rule that lets a part shrink or grow states where it stops, big enough to read as itself or not shown. `u` is one root-font step times the fit (`wideBase.css`). Read from the CSS; the values are not measured. Fixed sizes do not shrink or grow and are not listed.

| Part (`apps/web/src/`)                                                             | Shrinks or grows                   | Stops at                                                                                                                                                                         |
| ---------------------------------------------------------------------------------- | ---------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Drum, `--g` (`game/arenaLook.css`)                                                 | by the pattern count and the fit   | 4.25 u (four patterns or fewer) down to 2.5 u                                                                                                                                    |
| Ball beside the drum (`game/ballFlight.css`)                                       | with the column's free room        | 2.5 u up to the drum's height less 0.75 u                                                                                                                                        |
| Ball under the drum (`game/ballMachine.css`)                                       | with the drum                      | never under the plain ball (`--ball-today`, 5.5 u on a wide page)                                                                                                                |
| Flying ball (`game/ballFlight.css`, `--ball-from`)                                 | grows as it rolls                  | from 0.12 of the big ball (the drum ball's size) to the big ball                                                                                                                 |
| "Last numbers" balls (`--last-ball`)                                               | with the column's width            | their own two lines of text up to 2.5 u                                                                                                                                          |
| A column with the ball (`game/ballFlight.css`)                                     | with the fit                       | never under the drum, the gap and 8.5 em (two lines of the waiting words)                                                                                                        |
| A player's left column (`game/ballFlight.css`)                                     | with the fit                       | never under the drum, the gap and five of the smallest "Last numbers" balls                                                                                                      |
| A name in the wide standings (`--name-floor`, `widePanels.css`)                    | with the column                    | 0.6 em a letter of the longest name of all players; the name is never cut                                                                                                        |
| The same names between rounds (`--name-room`)                                      | with the window width              | shorter than the name below about 1150 px, then "…"; never under 11ch                                                                                                            |
| The points of a ranked list (`--note-floor`, `results.css`)                        | with the column                    | 0.65 em a digit of the highest points, and 2 em                                                                                                                                  |
| Own card's cells (`game/wideCards.css`, `liveCard.css`)                            | with the fit                       | never under 44 px; the number never under the text floor                                                                                                                         |
| Watched and followed cards' cells (`wideCards.css`)                                | with the fit                       | the number never under the text floor, the cell never narrower than it; a followed card's columns 1.6 cells                                                                      |
| Watched cards per row (`game/watch.css`, `.watch-pair`)                            | two pairs that wrap as units       | four across where the column holds both pairs, else two by two, never three and one; a card never narrower than its cells or its head (ten characters of the longest shown name) |
| Columns of the wide screens (`wideColumns.css`)                                    | shares of the width                | none under its content (`min-content`) or its cards' least width (two cards)                                                                                                     |
| The pause's news column (`--pause-news-w`)                                         | with the width                     | at least 26 u                                                                                                                                                                    |
| Pattern rows (`wideBase.css`)                                                      | the name's column                  | name, points and "+50 % first" never break; the tick is 1.125 u                                                                                                                  |
| "Patterns reached" columns (`host/hostPatterns.css`)                               | with the console's left column     | none under its pattern's name and points, which never break                                                                                                                      |
| The abort field (`wideBase.css`)                                                   | with the controls' column          | never under its hint, 12 em                                                                                                                                                      |
| Prize rows (`wideBase.css`)                                                        | columns by the width               | a column at least 18 u                                                                                                                                                           |
| A phone's ranked row (`results.css`)                                               | wraps under the name               | marks, points and "out" stay together on one line                                                                                                                                |
| The standings (`components/Standings.tsx`, the kit's least rows)                   | takes the column's rest            | never under 3 rows, the lines above them and the strip, at every window; the room comes from the status above (the large place stands beside it, `matchSide.css`)                |
| The final placement's list (`components/FinalPlacement.tsx`, the kit's least rows) | takes the column's height          | never under the kit's floor: 3 places and the own row (a result without an own card gives it the whole column)                                                                   |
| The host result's prizes (`host/WideConsole.tsx`, the kit's least rows)            | take the column's rest             | one row of prizes in sight at the fit's floor; the rules line, the buttons and the log link stay whole                                                                           |
| The result card's heading (`game/ResultCard.tsx`)                                  | two lines                          | "round N" and "out in cut N" never break; a winner's name has a line                                                                                                             |
| Classic result's prizes, player (`game/WideArena.tsx`, the kit's least rows)       | gives way at the fit's floor       | 3 prizes; the fit counts all of them first, then the list scrolls in its box                                                                                                     |
| Season icon in a cell (`arenaCards.css`, `liveCard.css`)                           | with the cell                      | 0.875 rem to 1 rem (phone 0.5 rem to 0.8 rem)                                                                                                                                    |
| Season badge on a small card's ball (`arenaCards.css`)                             | with the cell                      | 0.32 of the cell (phone 0.28); no least size                                                                                                                                     |
| Season name on the drawn ball (`arenaLook.css`)                                    | the icon stands in on a small ball | the name from 88 px of ball, at the text floor                                                                                                                                   |
| "Away" summary (`wideBase.css`)                                                    | scrolls in its box                 | at most 40 % of the screen                                                                                                                                                       |
| Own cards, lobby cards (`liveCard.css`, `game.css`)                                | columns by the width               | at least 19 rem and 20 rem (32 rem wide), never wider than the box                                                                                                               |
| Start tiles and prize grid (`host/host.css`)                                       | columns by the width               | at least 11 rem and 9 rem                                                                                                                                                        |
| Own cell on a phone (`liveCard.css`)                                               | with the lead font                 | never under 44 px                                                                                                                                                                |
