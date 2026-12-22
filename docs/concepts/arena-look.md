# The arena look: "A2"

Owner decisions of 2026-12-05 ("A, calm": no frames, more motion, a draw machine) and 2026-12-06 ("A2": the realistic machine, glossy balls everywhere, balls that drop into the card). On master since 2026-12-07 (PR #93); the polish after the owner's test of 2026-12-07 is on branch `feat/arena-polish` (draft PR #99). The rules the screens follow are in [docs/spec/01-game-design.md](../spec/01-game-design.md) §13 ("The arena look").

## What is the kit's, what is the game's

| The kit's, unchanged                                                                                                                        | The game's own (owner decision of 2026-11-20: a game keeps its look on its field)                   |
| ------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| Top bar, game bar, dock with chat strip and call slot, start card, `ResultFrame`                                                            | The draw machine, the glossy balls (current, last numbers, card heads), "Last numbers"              |
| Buttons and fields (`components.css`), notice strips, `ScrollBox` with its "More below" strip and, since v0.53.0, its thin scrollbar (K141) | The card (round cells, balls that drop in, rings), the patterns list, the won pill, the large place |
| Tokens (text, surface, accent, the four season colours, `--sk-color-on-season`), fonts, the motion switch-off under reduced motion          | The standings list and the golden "moved up" mark                                                   |

No kit token is overridden; no kit file is touched. Text uses the kit's text tokens only. The game's own colours below are decoration, or a fill under the kit's dark `--sk-color-on-season` text; the sweep's contrast check judges them in light and dark. **The chat strip keeps the kit's height** (owner decision of 2026-12-06), except on the final result page, where Bingo sets the kit's `--sk-dock-height` to 100 px at every window height (owner decision of 2026-12-07, `shell/dock.css`); a per-screen height is a kit wish (docs/concepts/kit-adoption.md).

## The draw machine

**How it moves (owner decision of 2026-12-07).** The drum turns all the time: calmly between draws (one turn in about 9 s) and clearly faster, winding up over about a second, from 1.5 s before a timed draw, while a drawn ball leaves the outlet, and in the last second of the speed window (where the host's next draw comes after it; the host's own time is not known ahead). Its 18 balls are a small 2D simulation (`drumSim.ts`: gravity, collisions with each other, the hub and the wall; the wall drags them along and the three spokes lift them like paddles), stepped in one `requestAnimationFrame` loop per machine (`useDrumMotion.ts`) that writes the balls' centres and the spokes' turn into the SVG, so they are carried up and tumble back down; every screen starts the same. The drawn ball still drops, rolls down the tube and flies as before (CSS, `drawTiming.ts` unchanged). Under reduced motion the drum turns at a third of its calm speed and the balls rest. The loop stops when the machine is off screen or the tab is hidden. Cost: the simulation step 0.06 ms per frame (median, 0.14 ms p95), all animation-frame work of a match page 0.5 ms median and 1.1 to 1.6 ms p95 (measured 2026-12-07 on the owner's PC class, player, spectator and host, light and dark). It replaces the balls' hop, the spokes' CSS turn and the whirl of the window's last second.

`BallMachine` draws one SVG (viewBox 330 × 212, hidden from assistive technology; no bitmap, canvas or WebGL). Back to front:

| Part         | What it is                                                                                                                                                                                                                            |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Stage light  | A soft glow behind it, decoration: a blue studio glow (about `rgb(70 150 255 / 55%)`) in the dark theme, a warm white one in the light theme; an elliptical floor shadow under the base                                               |
| Stand        | A brushed-steel base (vertical gradient, light top edge), a short pillar, two arc legs outside the drum from its axle mounts down to the base                                                                                         |
| Drum         | Clear acrylic: a glassy fill (highlight at the upper left, very low opacity in dark), a thick translucent rim with a thin white edge line and two specular arcs; 18 balls in the column colours that the turning drum tumbles (below) |
| Spokes, hub  | Three clear spokes with small clamps at the rim turn with the drum; the steel hub (radial gradient) does not turn                                                                                                                     |
| Outlet, tube | An outlet at the drum's lower right and a clear tube (translucent body, a bright upper edge) that curves out and slopes down to the right, on two small steel posts                                                                   |

The drum's diameter `--g` is 165 px at 1280 × 720 with the dock (the whole left column fits there), shrinks with the window's height to 80 px, and grows with it up to 208 px (times the fit's scale); the drawing is 2 g wide and 1.285 g high. On a phone it is the same drawing with `--g` = 6 rem at most, and, as before, only in windows 800 px high or more (a lower one shows the ball alone, so the whole card stays in view).

**A draw:** a small ball drops out of the outlet, rolls (rotating) down the whole tube, at its end jumps up in an arc to the current ball's place, where the real ball grows to full size with a small overshoot and a short squash and then rests. `drawTiming.ts` gives the length (2.2 s at most, half the shortest gap between draws); `useDrawArrival` decides on the render in which a draw arrives whether it plays; a new draw, the pause or the end puts the ball at its final state. The draw is visible to play at once: the ball, the card's ring, the announcement and the speed-window bar are not delayed. Under reduced motion nothing moves and the ball is in place. The speed-window bar stays under the current ball.

## The balls

One look (`glossBall.css`): the column colour with a specular highlight at the upper left, darker edges, a soft drop shadow, and a white centre disc with the letter and number in dark text; a season ball shows its name where it fits, its icon where it does not. The current ball is about 100 px at 1280 × 720, the last five numbers (newest first) about 52 px, the B I N G O heads above a card about 36 px (24 px on a phone). The machine's balls carry no text. A card's marked cell becomes such a ball without the disc, in its column's colour, and drops in from above with a small bounce in about 0.55 s; every cell follows the one rule below ("The cell rule"); plain cells keep the soft fill; a drawn, unmarked number keeps its ring, dot and slow pulse. Cells grow with the fit where there is room, never below the floors (numbers 16 px, cells 42 px under the chat strip on the wide page, 44 px on a phone).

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

- **Scope:** the class `arena-look` on the two arena roots (`WideArena`, and the stacked arena of `MatchScreen`) scopes every rule in `arenaLook.css`, `arenaCards.css`, `glossBall.css` and the machine's; the wide host console during a running match carries it too (owner decision of 2026-12-06: no panels, the machine with the current ball, the speed-window bar and the last numbers on the left, Draw next, the host/timed switch and Abort in the middle, the dense standings on the right). Components shared with other screens (`CurrentBall`, `WideBall`, `Standings`, `TapGrid`, `CardGrid`, `PatternsPanel`) take the look through optional props or data attributes and render as before without them.
- **Machine:** `BallMachine` (SVG, `ballMachineArt.css` for its colours, `ballMachine.css` for its size and the draw; the drum's motion is `drumSim.ts` and `useDrumMotion.ts`); `ArenaBall` joins it with `CurrentBall`, which sits over the drawing where the small ball lands.
- **Last numbers:** `LastNumbers` keeps every draw as a child of `draw-ticker` (older ones `hidden`), as the plain ticker does.
- **Cards:** `TapGrid` and `CardGrid` mark each cell with its column's tone, its season and, in a live card, a drawn but unmarked cell (`data-drawn`); the look is CSS on those attributes and on the card's `--cell-*` values and the heads' `--letter-bg`.
- **Patterns:** `PatternsPanel` shows "first: <name>" beside a pattern once someone was first (visible, 14 px, muted); the bonus in brackets and "still open" are for screen readers. `PatternWon` says "First <pattern>! +n" when the viewer was first, else "<pattern>! +n", with the points the server awarded (the playback fold keeps them per pattern, `award`).
- **Standings:** `useRankMoves` compares the order of two draws; `RankRow` shows the golden "▲" ("moved up"); the row slides up 18 px with a golden glow of 1.2 s, above the rows it passes and on an opaque background (`--look-slide`: the glow's amber mixed into the kit's surface) that stays whole for the slide and fades with the glow, so no row shows through another while one moves (owner answer of 2026-12-15; `arenaStatus.css`, `slideRows.test.ts`). The own row is not sticky: it has a glass background and, when it scrolls out of view, the kit's strip below the list shows it.
- **Sweep:** the turning spokes and tumbling balls (2026-12-07), the draw, the landing ball, a mark dropping in and the four ideas below are declared as intended motion (owner decision of 2026-12-06) in `e2e/acceptance/arenaMotion.ts`; the current ball's text follows the ball (`TEXT_SIZES`).
- **Files:** `ballMachine.css` (size and motion) with `ballMachineArt.css` (colours), `arenaLook.css` (tones, machine size, ball text, last numbers) with `arenaStatus.css` (patterns, pill, place, standings), `arenaTogo.css`, `arenaRain.css`; none over 300 lines.

## No frames on any screen

(The kit's result frame is no longer an exception since the evening of 2026-12-06: see "The owner's test of 2026-12-06, evening".)

Owner decision of 2026-12-06: no Bingo screen draws a border, a panel surface or a box shadow around its own parts: the lobby with My matches, registration and the waiting room, the round, the pause, the end of a match outside the kit's result frame, the host console, the new-match form, the leaderboard, the account and admin pages, Test a match and Verify. `src/frameless.css` makes the kit's `.sk-panel` a layout box only (none of the kit's own parts uses it); the pages drop their own boxes at the source (admin match, seasons overview, league stats, the cut screen, the create-form steps). Parts are told apart by space, the small uppercase caption or a thin line (lobby entries, admin matches, the create form's steps).

**What stays framed, and whose it is:** the kit's header and game bar, the dock with its chat and call slot, StartCard and ResultFrame (kit parts); the controls (fields, buttons, the segmented switch, chips, the start tiles that show their selection by a border, the "out" badge); the alert strips (`.notice-strip`, the maintenance banner) and the floating popover of the log link (it needs a surface to read over the page); the player's own bingo card (`.live-card`, a card, not a frame). A kit wish candidate: a frameless variant of `.sk-panel` (`--bare`), so a game need not strip it. Delivered in kit v0.55.0 (K149, 2026-12-07): every Bingo panel is `sk-panel sk-panel--bare` (the notice strip keeps the kit's panel), and `frameless.css` keeps only the focus rule of a scrolling region. The caption is the kit's `sk-caption` since then (K147).

## The type scale and the spacing

Defined once in `src/typeScale.css` (Bingo's own rem values; no kit token is overridden; the 32 px font setting still scales them):

| Role                     | Size                                         | Notes                                                                        |
| ------------------------ | -------------------------------------------- | ---------------------------------------------------------------------------- |
| Page title (h1)          | 24-28 px, bold                               | `clamp(1.5rem, 1.1rem + 0.9vw, 1.75rem)`: 28 px at 1280 px, 24 px on a phone |
| Section heading (h2, h3) | 18 px, bold                                  | lobby entry titles, "My matches", the pause's heading                        |
| Caption                  | 14 px, bold, uppercase, letter-spaced, muted | over a part of a screen (Standings, Patterns this round)                     |
| Body                     | 16 px                                        |                                                                              |
| Secondary text           | 15 px, muted                                 | `.sbr-muted`, `small`                                                        |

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

## The ball beside the drawing (owner decision of 2026-12-06)

On a wide page the current ball stands in the free room right of the draw machine's drawing, inside the left column, as large as that room allows (the room's width and the drawing's height; never over the card, which is the next column): about 100 px or more at 1280 × 720. A new draw: the small ball rolls down the tube and is gone at its end; there the real ball appears small and flies over into its place, growing on the way (`ball-fly`, the second half of the draw's time), and stays until the next draw. Fairness and timing are unchanged (the ball is in the page, with its number, from the draw's arrival); reduced motion puts it in place. The machine gets smaller by 29 px of height for each pattern beyond five so the left column never scrolls (`--patterns`). Files: `ballFlight.css`, `ArenaBall.tsx` (`beside`).

Since 2026-12-07 "Last numbers" stand in that room too, under the ball (beside the drum, no longer under the machine): five small balls across the room under their caption, a row of fixed height that reaches one row below the drawing, so the ball keeps the drawing's height. The drawing is never wider than the column less 204 px, the room five small balls need. The "Speed window" line stays under the machine. The host console has the same left column (the machine, "Last numbers", "Patterns reached"); its middle column holds only the draw controls and abort.

## The match log dialog

"Whole match log" is a real dialog (`role="dialog"`, `aria-modal`) rendered into the page's body so no layout box can shrink it: its own surface and border, the page dimmed behind it by the kit's scrim, a heading, Close at its top right, focus moved into it and back to the link on close, Escape closes it. The same on the player's and the host's page.

## The owner's test of 2026-12-06, evening

Decisions of that evening, as facts:

- **Lobby.** The lines between the "My matches" rows are 2 px and one step darker than the other dividers (`--sbr-rule`: the border colour a quarter toward the text colour, in both themes). The finished and cancelled entries have the same line between them; their heading is a section heading like "My matches" (same size, weight and colour) with a thin full-width line above it. The open and running cards have no line between them. The TEST and LIVE badges stand centred on the title's line and are the same size (2026-12-06, late evening: they sat high on the baseline like a superscript); in a "My matches" row the TEST badge stands apart from the title and no taller than the row; on the host's waiting page it stands beside the title.
- **"More below" is a soft fade.** At the bottom edge of a scrolling box the kit's strip (a solid surface band with a border line) is replaced, by Bingo's own CSS (`scrollFade.css`, after the kit), with a fade from transparent to the page background, 2.5 rem high, with the text in its solid lower part. Since kit v0.54.0 (K143, 2026-12-07) the fade is the kit's own and Bingo's override is gone: clear at the top, the page colour (`--sk-scroll-fade`) from 45 % down, so nothing of the next row shows through the words; Bingo's scroll boxes stand on the page, so none sets `--sk-scroll-fade`.
- **Balls.** The current ball and the "Last numbers" balls are the glossy ball in the column's tone with the number on the tone (no white disc; the white centre stays only on the B I N G O heads). "Last numbers" is always one row of five (a grid of five equal columns that shrinks with the column, 52 px at most), the oldest dropping out on the right; the column letter stands small above the number (on a phone, where every pixel counts, beside it). Its heading "Last numbers" shows only when a ball is listed under it (2026-12-06, late evening): at the first draw the current ball is the only one, so there is no heading, on the host console and the spectator screen alike.
- **Season cells on the small read-only cards** (opponents, spectators, a bot's card): the ring encloses only the number; the season icon is a small badge (its own season colour, the dark silhouette at 78 % of it) on the ring's top edge, so no line crosses it, in both states; in the right-hand column (O) it stands left of the number, so it does not stick out past the card (2026-12-06, late evening). Since 2026-12-07 (owner finding: the badge covered the second digit, "3?", "4?") the badge stands against the number's own box, just beside its last digit, and is as wide as the room the number leaves in the cell (18 px at most, no least size): on a phone and at a large font it shrinks instead of reaching over a digit. Since 2026-12-09 (picture review: a mark over the neighbouring ball) it stays inside its own cell, beside the number, on the own and the watched cards alike: half of the cell's room less the number, never into the gap or the next cell. The own card's check badge keeps its corner, 4 px out, inside the 6 px gap. The player's own card keeps its icon under the number, 2 px below the number's box. `e2e/seasonIcons.spec.ts` measures, per season cell, that the icon's box does not intersect the number's text box, on the own and the watched cards at 1280x720, 1920x950, 390x844 and the 24 px font.
- **Host console and spectator.** (Since 2026-12-07 the host console's patterns are "Patterns reached", see below.) The columns that scroll show the kit's thin scrollbar rule (`thinScrollbars.css`: thin and transparent until the pointer is over the box or it has focus). A pointer that cannot hover (a touch screen, a pen) gets the thin bar too, always in the muted text colour, on those columns and on the standings list (owner finding of 2026-12-07: the host console standings showed the thick bar with arrows); the "More below" fade stays. "Top of the round" rows and the final placement's rows are plain rows with thin dividers, no grey box per row. A player's name is never broken inside (no hyphen break, no ellipsis): it moves to the next line as a whole. The own row in the strip below the standings stays on one line: the small "out" badge and the points; the long text ("out in cut 1 · 0 pts") is its tooltip and its text for screen readers.
- **Check badge.** A marked cell's check is a white disc with a dark check and a thin dark rim, visible on the dark page as on the light one (2026-12-06, late evening: the dark disc vanished in the dark theme).
- **Final result page.** No frame (since kit v0.54.0 the kit's `<ResultFrame frameless />`, K144; before, Bingo stripped the cards in `frameless.css`), one list with thin dividers; places 1 to 3 are normal rows with a small glossy gold, silver or bronze medal (the season colours and the text colours, no new fixed colour) before the name; the line "You finished #N of M" is gone (the big place stays in the player's status); "Back to the call" is a button in the row of "Back to the lobby" and "Verify this match" (2026-12-06, late evening; order and wrapping since 2026-12-07, below).
- **The docked chat strip** is 150 px high at every desktop height (2026-12-06; the kit's `--sk-dock-strip-height`, K159, kit v0.58.0, 100 to 190 px; the final result sets 100 px for its own screen in `shell/shell.css`). Before v0.58.0 it was 150 px only under 760 px high (`--sk-dock-low-height`, K142).

## The owner's test of 2026-12-07

Decisions of that day, as facts:

- **No scrollbar in the play columns.** On the player's, the player out's, the spectator's and the host's screens, in every stage, the left column (machine, ball, "Last numbers", speed window, patterns, the log's link) and the middle column (the card or the watched cards, the host's controls) never scroll and show no scrollbar, at 1280 × 720, 1278 × 629, 1366 × 768, 1920 × 950 and 1915 × 1008 with the docked chat, light and dark. The standings may scroll inside their own box with the thin bar and the kit's fade; the viewer's own row shows whole with its points. What made it fit, in the owner's order of preference: "Last numbers" beside the drum (above; in a column too narrow for the room of 204 px, a watcher's, the row stands under the machine across the column); "Patterns reached" moved to the host's left column, in two compact columns in a window under 800 px high; then smaller: the small balls 32 px at most in a window under 700 px high, and the drum's height budget counting the log's link (it is smaller only where the window's height sizes it, 1278 × 629 and lower). The host console, whose host does not tap, shows the speed-window bar but not its line of text in a window under 700 px high. `e2e/playColumns.spec.ts` measures it through a royale's three stages.
- **The speed window opens at the landing** (owner decision of 2026-12-07, replacing the first polish where the bar ran only the rest of a window counted from the draw, about 0.8 s with the defaults): the server's window is [draw + landing, draw + landing + window], landing = `landingMs` (`packages/contracts/src/config/drawTiming.ts`, moved there from the web app so the server and the screens share it); a tap before the landing counts as one at the landing; the missed-number delay, the window's close and the next draw count from the landing too. On the screens the newest draw rides on the ball at once and reaches the cards (ring, glow, tap), "Last numbers", the standings and the screen reader at the landing (`useLanding`); the bar appears at the landing and runs the whole window. Finished matches keep their scores (the log holds each mark's points).
- **The drum keeps turning** (owner finding of 2026-12-07: on the player's and spectator's screens it stopped while the big ball was shown, and stuttered). Cause: the drum's step clamped every frame to 1/30 s, and the screens had long frames after each draw (the whole event log folded again on every render, and the card glide measuring the layout on every render), so the drum lost most of its turn. Now a long frame is stepped in pieces up to a quarter second (`drumSim.ts`), the log is folded once per update, and the glide measures only when the order or the size changes.
- **"Join the call"** in place of the kit's "Back to the call", only while a shared call is live (owner decision of 2026-12-07; kit wish in kit-adoption §22).
- **Check badges** never cover a number (`e2e/seasonIcons.spec.ts` measures each marked cell's badge against its number). **Marked balls** on the small cards are round (1:1), never ovals.
- **Watched cards** follow the standings order (#1 #2 on top, #3 #4 below) and fade in at their new place in about 400 ms when two swap; no fade under reduced motion. A card never travels: two that swap would cross, and a figure lay over the neighbour's name for part of the move (played match of 2026-12-22, 390x844; owner order of the same day). Places are measured inside the cards' box, and nothing settles when the box changed its size: at a round's end the column takes a new shape in the same step as the ranks (cards gliding from their old places once flew over each other and over the final's announcement, played match of 2026-12-13).
- **Patterns this round** (player and spectator): an open pattern shows a small muted "+50 % first" beside its points; a taken one a small grey check and "first: <name>" with no bonus hint; the viewer's own won patterns keep the filled circle with the check. Screen readers hear the whole sentence.
- **Patterns reached** (host console): one row per active pattern with its name and points; a reached one also "first: <name> · draw <n> (<ball>)" and "+N more" for the others who reached it; the open ones muted below; a newly reached row glows briefly (not under reduced motion). Long names wrap.
- **Focus rings** show only for keyboard focus and only on the focused control: a click on an empty spot of the play area no longer draws a ring around it after a key press, and a clicked standings name has no ring.
- **"Tap not accepted".** A cell already on its way to the server is not sent a second time (a held Space key or a double tap), and a refusal for a cell that is already marked reads "<ball> is already marked".
- **Spring under a drawn, unmarked number** (light theme): the Spring icon is drawn in a darker shade of its own green, at least 3:1 against its ground. At the 24 px font the small cards' season badge may shrink to the 8 px colour dot.
- **Final result page.** The chat strip is 100 px high there at every window height (a local override of the kit's `--sk-dock-height`; a per-screen height is a kit wish). The buttons keep their own width, 44 px high, in a row with a small gap, in the order Back to the lobby (primary), Join the call, Verify this match; the row wraps as a row, never one full-width stack, and stands in the right column on a wide page (owner decision of 2026-12-16). Places #1 to #3 show whole without scrolling at the sizes above.
- **The result card.** Its heading names whose card and which round it is: "Your card · final" for a finalist, "Your card · round N · out in cut C" for a player out, who sees the card as it was at the end of their last round (its own draws, not the final's). A small "Winner's card" button shows the winner's final card and back; a spectator sees the winner's card with its heading. The server sends the winner's card to every viewer once the match is over.

## The speed-window bar measured (2026-12-08)

The bar's timing was measured, not judged by eye (decision of 2026-12-08: the bar runs the speed window ±100 ms from the landing on every draw a player can tap). The measurement plays full royales through the preview. It records for every draw, on the player's screen and the host console:

- when the update's WebSocket frame came;
- when the ball rendered;
- every instance of the bar's animation, read from the animation's own timeline;
- the tab's visibility;
- every frame longer than 50 ms.

The table is in docs/MORNING.md. Before the fix, every bar ran its full 3 s once shown, but it started late, 837 ms after the landing at the median on the player's screen. Two causes, both fixed:

- **The bar was mounted twice per draw.** Its key held a time that an effect set after the render, so the bar started again once that effect ran: 373 ms later at the median on a busy page. Now the key is the draw itself.
- **Everything counted from the render, not from the draw.** The ball rendered 473 ms (median, up to about a second) after the update reached the page: the page folds the log and renders the cards first. The room now stamps when a step's frame arrived. The landing hold, the ball's flight and the bar (with its wait) count from that moment (`useStartedAt`: the draw's new CSS animations get the arrival as their start time on the document timeline). A late render then shows them where they should already be.

The same matches measured the pace of timed draws (D12 of 2026-12-08: the set interval is the real pace). At 5.5 s the draws came every 5.7 to 5.8 s at the median. The server's timed work polled every 250 ms, so a draw and its window close each waited for the next poll. Once the two waits together passed the 0.3 s margin, the next draw came late. Now the server wakes at the due time of its own timed work (docs/spec/02-software-architecture.md §5.3): the draws come every 5.50 s at the median (5.46 to 5.54 s for 90 % of them, read on the screen).

`e2e/speedWindowBar.spec.ts` checks 20 consecutive draws on every run:

- one bar per draw;
- the landing 2.2 s after the draw's step arrived;
- the run 3 s;
- each within 100 ms.

**The line under the machine** reads "Speed window: N s from when the ball lands", with the match's own window.

**A late update (2026-12-08).** Each draw's update carries the server's draw time and landing time (`drawn: { at, landsAt }`). The page counts the bar from the server's landing, corrected by the clock offset (the kit's `clockOffset`): an update 300 ms late gets a bar 300 ms shorter that ends where the server's window ends. The seed check's window uses the same timing values as a live match (the landing, then the window).

## The player figure (decision of 2026-12-08)

Every player has the kit's figure (kit v0.57.0, K153; spec D69):

- **Busts before names** in every dense row: the standings (live and the pinned own row), the final placement, the podium, the recap's "Top of the round", the watched cards' heads, the waiting room, the host lobby's list, the leaderboard and the profile. The bust is the row text's height (1.25em, pulled into the line with a negative margin), so no row grows; the no-scroll and top-3 checks stay as they were.
- **Full figures** beside the viewer's own place in the player status, and for the winner on the final result card, laughing (the kit's "laugh"). The winner's bust in the final placement and on the podium laughs too.
- **Decorative** wherever the name stands beside it (every place today): a screen reader hears the name, not the figure. A figure alone would carry "<name>'s figure".
- **No motion yet**; the kit draws an outline and a light rim, so a figure reads on light and dark grounds.
- **Not shown:** "My matches" lists matches, not player names, so it has no figure; the seed check's bots have no figure codes (nothing is sent), so the seed check shows none.

## The picture review of 2026-12-08

Three findings from the 96 review pictures (branch `fix/kit-0.57.1`), solved by the one scale ("Scaling rules" below), not by rules or measures of their own:

- **The buttons after a match.**
  - With "Join the call" a result has three buttons, and at 1280x720 "Verify this match" stood alone on a second line.
  - On the wide screens the buttons stand in one row. Their padding (0.75 u a side) and gap are steps of the scale, their text is the scaled body type, and their height is the touch target.
  - Checked in `e2e/playColumns.spec.ts` with a live call.
- **Standings rows on one line.**
  - The own row's bold name and its "▲" pushed "35 pts" to a second line at 1280x720.
  - On the wide screens a ranked row never wraps. The rank's column is 2.4 of its own type, and the gaps are the scale's.
  - The name keeps its whole width: never cut, ellipsised or broken.
  - Phones keep the wrap.
  - Checked in `e2e/playColumns.spec.ts`: the points are level with the rank in every standings row and the pinned own row, for player, spectator and host, at every stage, in both themes.
- **Round watched cells.**
  - At 1278x629 the watched cards' cells were flat ovals, and their balls were smaller than their numbers.
  - Every cell is as wide as high and never smaller than its number. Its number's type is a share of the cell, down to the card numbers' 16 px floor, and where the floor holds, the cell follows the number.
  - Checked in `e2e/seasonIcons.spec.ts` at the review's six sizes and a 24 px root font, and under the docked chat strip in `e2e/playColumns.spec.ts` (`e2e/roundCells.ts`).
  - In the owner's window under the chat strip (1278x629) the four watched cards fit their column since the decision below ("Watched cards").

## Scaling rules

Owner rule of 2026-12-08, evening: no special solutions for particular window sizes or font sizes, except the phone layout; everything on the desktop follows one style that scales with the space it has. This section is the inventory taken on `fix/kit-0.57.1` at `1b704f7`, before the change: every rule in `apps/web` that applies only at a particular desktop width, height, aspect, font size or fit scale, and every rule this branch added for the three findings of the picture review. "Replace" means one shared scaling rule can take its place; "keep" names why it stays.

### Phone and layout switches (as found on 2026-12-08)

The stacked phone layout is its own layout; these rules chose it or belonged to it. Kit rule K155 (2026-12-08, below) replaced every one of them: the verdicts of this table are the inventory's, not today's.

| Rule                                                                                                                                                      | What it does                                                 | Verdict                                                                      |
| --------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------ | ---------------------------------------------------------------------------- |
| `apps/web/src/useWideScreen.ts:17` (960 px and 52 root-font steps)                                                                                        | chooses the wide match screens or the stacked phone layout   | keep: the phone switch                                                       |
| `apps/web/src/components/results.css:193` (max-width 480 px)                                                                                              | a phone's ranked row wraps, out rows drop their marks        | keep: phone                                                                  |
| `apps/web/src/components/results.css:25` (min-width 960 px)                                                                                               | the cut screen as one line beside the play area on a desktop | keep: phone/desktop switch                                                   |
| `apps/web/src/game/arena.css:121` (max-width 640 px)                                                                                                      | phone arena                                                  | keep: phone                                                                  |
| `apps/web/src/game/arenaLook.css:104` (max-height 800 px, `:not(.wide)` only)                                                                             | a low phone shows the ball without the drum                  | keep: phone                                                                  |
| `apps/web/src/game/liveCard.css:75`, `:89` (max-width 959 px)                                                                                             | the stacked card's cells                                     | keep: phone                                                                  |
| `apps/web/src/game/watch.css:67` (max-width 959 px)                                                                                                       | the stacked watched cards                                    | keep: phone                                                                  |
| `apps/web/src/host/host.css:50`, `:116` (max-width 959 px)                                                                                                | the stacked host console                                     | keep: phone                                                                  |
| `apps/web/src/shell/shell.css:43` (min-width 960 px), `:69` (`@container page`, 48rem)                                                                    | the page's desktop frame                                     | keep: phone/desktop switch of the page                                       |
| `apps/web/src/host/hostLobby.css:20`, `:33` (`@container page`, 48rem)                                                                                    | host lobby in two columns where the page has room            | keep: page layout switch (stacked or side by side)                           |
| `apps/web/src/game/seasonsOverview.css:64`, `apps/web/src/quicktest/quicktest.css:38`, `:89`, `apps/web/src/league/league.css:136` (min-width 640/960 px) | lobby, quick test and league pages, phone or desktop         | keep: phone/desktop switch of the page                                       |
| `apps/web/src/league/league.css:107` (`@container`, 34rem)                                                                                                | the league table's columns fold on a narrow page             | keep: phone (outside the match screens)                                      |
| `apps/web/src/components/podium.css:81` (`@container`, 46rem)                                                                                             | a podium too narrow for three names side by side shows rows  | keep: phone, tablet and large font (outside the wide match screens' columns) |
| `apps/web/src/motion.css:43`, `apps/web/src/shell/shell.css:26`, `apps/web/src/thinScrollbars.css:26`, `:37`                                              | reduced motion, hover, fine pointer, forced colours          | keep: not a size                                                             |

### Wide match screens: special cases (replaced by the one scale)

| Rule                                                                                                                                                                                            | What it does                                                                                          | Why it was added                                                                       | Verdict                                                           |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| `apps/web/src/game/wideLow.css:19` (max-height 799 px)                                                                                                                                          | pattern rows as tall as their tick                                                                    | the log link fell 21-25 px below the left column at 1278x629 and 1366x768 (2026-12-07) | replace                                                           |
| `apps/web/src/game/wideLow.css:32` (max-height 759 px)                                                                                                                                          | closer page, head and parts; smaller ball; the ball's number a step smaller; closer gaps and panels   | low windows                                                                            | replace                                                           |
| `apps/web/src/game/wideLow.css:75` (max-height 649 px)                                                                                                                                          | smaller ball, closer patterns, smaller watched cells                                                  | the owner's window 1278x629                                                            | replace                                                           |
| `apps/web/src/game/wideLow.css:112` (max-width 1099 px)                                                                                                                                         | other column shares in the round and the pause                                                        | a narrow desktop                                                                       | replace                                                           |
| `apps/web/src/game/wideLow.css:124` (max-height 619 px)                                                                                                                                         | the title a step smaller, one row of numbers, small pattern text, compact host controls               | 1024x600                                                                               | replace                                                           |
| `apps/web/src/game/widePanels.css:252` (max-height 619 px)                                                                                                                                      | hides the patterns line between rounds                                                                | low windows                                                                            | replace                                                           |
| `apps/web/src/game/arenaLook.css:89` (`100vh`, `100cqw`, `--patterns`)                                                                                                                          | the drum's size from the window's height and the column, smaller for each pattern beyond five         | the left column never scrolls                                                          | replace (the pattern count stays: it is content, not size)        |
| `apps/web/src/game/arenaLook.css:168` (max-height 699 px)                                                                                                                                       | a season's ball shows its icon instead of its name                                                    | low windows                                                                            | replace                                                           |
| `apps/web/src/game/ballFlight.css:41` (max-height 699 px)                                                                                                                                       | "Last numbers" at most 32 px                                                                          | five patterns at 1278x629                                                              | replace                                                           |
| `apps/web/src/game/ballFlight.css:91` (`@container`, 23.25rem)                                                                                                                                  | "Last numbers" under the machine in a narrow column                                                   | a watcher's left column at 1280 px                                                     | replace                                                           |
| `apps/web/src/game/game.css:138` (min-width 960 px and max-height 699 px)                                                                                                                       | the lobby's parts stand closer                                                                        | short windows                                                                          | replace                                                           |
| `apps/web/src/host/hostPatterns.css:56` (max-height 799 px)                                                                                                                                     | the host's patterns in two columns                                                                    | 85 px over at 1278x629 (2026-12-07)                                                    | replace                                                           |
| `apps/web/src/host/hostPatterns.css:66` (max-height 699 px)                                                                                                                                     | the host loses the speed-window line                                                                  | 22 px over at 1278x629                                                                 | replace                                                           |
| `apps/web/src/game/wideBase.css:62` (`9vh`)                                                                                                                                                     | a single card's middle column from the window's height                                                |                                                                                        | replace                                                           |
| `apps/web/src/game/wideCards.css:19` (`15vh`)                                                                                                                                                   | the round's ball from the window's height                                                             |                                                                                        | replace                                                           |
| `apps/web/src/game/wideCards.css:52`-`:74`, `:178`-`:187` (`100cqh`, `100cqw`, 42 px under the chat strip)                                                                                      | the own and the followed card's cells from the column's box                                           | the cards fill their column; K18 keeps 42 px under the strip                           | replace (the 44/42 px floor stays: a kit floor)                   |
| `apps/web/src/game/wideCards.css:92` (`data-head-lines='2'`) with `apps/web/src/game/useWrappedHeads.ts:25`                                                                                     | watched cells give up a line where a head wrapped                                                     | 1280x720 and 1278x629 lost two cards (sweep of 2026-12-08)                             | replace                                                           |
| `apps/web/src/game/wideCards.css:102`-`:128` (`50cqh`, `50cqw`, `20rem`)                                                                                                                        | the watched cards' cells from the grid's box                                                          | four cards whole                                                                       | replace                                                           |
| `apps/web/src/game/wideCards.css:137`-`:165` (this branch)                                                                                                                                      | a watched cell round in its wider column, reaching into the gaps, kept clear of the next row's digits | finding 3 (ovals, balls smaller than numbers at 1278x629)                              | replace                                                           |
| `apps/web/src/components/useRowFit.ts` and `apps/web/src/components/results.css:166`-`:191` (this branch: `is-wrapping`, `is-terse`, the name's type set per row, the floor from the root font) | each standings row measured and its name set smaller, an out row's marks and lead hidden, else wrap   | finding 2 ("35 pts" on a second line at 1280x720)                                      | replace                                                           |
| `apps/web/src/game/useOneRow.ts` and `apps/web/src/components/results.css:254`-`:287` (this branch: `is-stacked`)                                                                               | the result's buttons in one row where they fit, else stacked                                          | finding 1 ("Verify this match" alone at 1280x720)                                      | replace                                                           |
| `apps/web/src/game/WideArena.tsx:86`, `apps/web/src/host/WideConsole.tsx:63` (`useFitScale`)                                                                                                    | the kit's fit: scales the screen down only when its height overflows                                  |                                                                                        | replace by the space scale (below), which the kit's tokens follow |

Count before: 22 special cases on the wide match screens (the 22 rows above: 15 media, container and viewport-unit rules, the per-size cell rules, 3 JS measures with their classes and the kit fit's height-only scale); 14 groups of phone, layout-switch and non-size rules kept.

### The kit's fit and switch points only (K155 of 2026-12-08)

Kit rule K155 (owner decision of 2026-12-08): a game has no rule of its own for a particular window size or text size. It may use only the kit's shared switch points (the phone layout under 900 px or in portrait and its steps, "Signed in as" from 1600 px, the result's two columns from 900 px; the low chat strip under 760 px high ended with kit v0.58.0) and the kit's two choices (`foldBelow`, `--sk-dock-strip-height` between 100 and 190 px, at every height since v0.58.0). Where a game rule mirrors a kit switch point, the game uses the kit's own mechanism, not a copy.

A first answer the same evening, `useSpaceScale.ts` (a scale of the game's own from the game area's box), is itself such a rule and is gone. What stands now:

**The fit.** The wide match screens (`WideArena.tsx`, `WideConsole.tsx`) use the kit's `useFitScale('bingo', signature, self, { afterFonts: true })`: the kit shrinks the screen's `[data-sk-fit-fixed]` columns until they fit (height and width, the tighter axis; from the kit's 0.6 up to 1.5 where there is room since v0.58.0, K158; the arena grows like the console since 2026-12-09) and sets `--fit` and `data-sk-fit-scale`. `--u` is `--fit` times 1 rem (`apps/web/src/game/wideBase.css`); every box without text is a fixed number of units, as before (the kit's spacing steps 0.5, 1, 1.5, 2.5 u, the gap 0.25 u, the ball 5.5 u, the drum 3.75 u less 1.25 u per pattern beyond five, "Last numbers" 2.5 u at most, the own cell 3.25 u, a watched cell 1.6 u, the B I N G O balls 2.25 u, rows 1.5 u, the tick 1.125 u, the host's draw button 4 u). The text takes the kit's `--sk-fit-font-size-*` tokens and floors.

**The one layout switch.** The kit's `useDockView()` marks the root itself while a component reads it (`<html data-sk-view>`: `desktop` from 900 px wide in landscape, else `phone`; kit v0.58.0, K164; `AppShell.tsx` reads it, Bingo sets no mark of its own). The match screens, the lobby and the seasons overview choose their layout from the same hook; every stylesheet switch is a selector on `:root[data-sk-view='phone']` or `:root[data-sk-view='desktop']`. `useWideScreen.ts` (960 px and 52 root-font steps) and `useDesktopWidth.ts` (960 px) are gone, so a large font no longer turns a desktop into the stacked layout: the kit's fit makes the room.

**Card numbers.** Every card number, the own card's and the watched cards' alike, follows the kit's text floor (`--sk-floor-text`, 14 px at the normal root; owner decision of 2026-12-08). It is a floor only: numbers stay larger wherever there is room. The owner decision of 2026-11-20 (16 px for the own card) is replaced.

**A cell is never smaller than its number** (unchanged): the number's type is the cell's room less the ball's 2 px ring over its share (1.45 on a watched card, 2.2 on the own and the followed card), between the kit's text floor and its token; the cell is the largest of its room, the kit's 44 px target (no 42 px cells under the chat strip any more; K18's 42 px was a game rule) and the number's share plus the ring.

**Phones.** The own card's cell is 2.2 of the kit's lead size, never under the kit's 44 px target, its number the cell over 2.4, never under the kit's text floor; a followed card the same; the four watched cards two by two, 1.75 rem with the body size, the name on a line of its own. Where five cells are wider than the card (a 32 px root font on a 320 px phone) they share the card's width (`apps/web/src/game/liveCard.css`; sweep of 2026-12-16). No window or box measure.

**The round's columns** (`apps/web/src/game/wideColumns.css`): no column has a size of the game's own; each is a share of the free room above a least width that comes from its content. The round: side, cards and standings share 0.8 / 1.6 / 1; the side and the standings are never narrower than their `min-content` (the standings' rows are one line: `minmax(max-content, 1fr)` on the arena); the cards' column is never narrower than its cards: `--own-card-w` (five cells, each at least the kit's 44 px target, plus padding and gaps), `--follow-card-w` (a followed card) or `--watch-pair-w` (two watched cards and the gap). The pause and the result keep a zero least width in the side column (the patterns line hides itself where it does not fit), except the result's three buttons, which stand in one row of their full width. An explicit calc for the cards, because `min-content` and `auto` see no content inside the contained `.arena-cards` and gave a 0 px column. The host's console keeps shares (`minmax(0, …)`). Result: the arena grows to the kit's ceiling of 1.5 (fit 1.265 at 1280x720, 1.438 at 1366x768, 1.5 from 1920x950; docs/MORNING.md "The fit, measured before and after").

#### Every game size rule removed (line numbers before, at `4c52284`)

| Rule (before)                                                                                                                                                                    | What it did                                                       | What replaces it                                                                                                 |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| `apps/web/src/game/useSpaceScale.ts` (whole file)                                                                                                                                | the game's own scale from the game area's box                     | the kit's `useFitScale`                                                                                          |
| `apps/web/src/useWideScreen.ts:17`-`:23`, `:39` (matchMedia 960 px, innerWidth ≥ 52 root steps, ResizeObserver)                                                                  | wide match screens or stacked                                     | the kit's `useDockView`                                                                                          |
| `apps/web/src/useDesktopWidth.ts:15`-`:24` (matchMedia 960 px)                                                                                                                   | the seasons overview's layout                                     | the kit's `useDockView`                                                                                          |
| `apps/web/src/components/results.css:25` (min-width 960 px)                                                                                                                      | the cut screen as one line                                        | `:root[data-sk-view='desktop']`                                                                                  |
| `apps/web/src/components/results.css:160` (max-width 480 px)                                                                                                                     | smaller ranked rows, an out row's seasons hidden                  | `:root[data-sk-view='phone']`                                                                                    |
| `apps/web/src/components/podium.css:78`, `:81` (`@container`, 46rem)                                                                                                             | the podium as rows where three names do not fit                   | `:root[data-sk-view='phone']`; the measuring box in `Podium.tsx` is gone                                         |
| `apps/web/src/game/arena.css:121` (max-width 640 px)                                                                                                                             | the phone arena's head and gaps                                   | `:root[data-sk-view='phone']`                                                                                    |
| `apps/web/src/game/arena.css:172` (`min(5.5rem, 25vw)`)                                                                                                                          | the phone ball, a quarter of the width at most                    | 5.5 rem                                                                                                          |
| `apps/web/src/game/arenaLook.css:89` (`min(6rem, 28vw)`)                                                                                                                         | the phone drum                                                    | none: a phone shows the ball without the drum (below)                                                            |
| `apps/web/src/game/arenaLook.css:94` (max-height 800 px)                                                                                                                         | a low phone shows the ball without the drum                       | every phone does (the stacked arena is the kit's phone view), so a card stays whole on a 360x640 phone; kit wish |
| `apps/web/src/game/game.css:139` (min-width 960 px)                                                                                                                              | the lobby and the waiting room closer on a desktop                | `:root[data-sk-view='desktop']`                                                                                  |
| `apps/web/src/game/liveCard.css:28`-`:33` (`4.5vw`, `15vw`, `100vw`, `24px`, `1.6vw`)                                                                                            | the card's padding, cells and numbers from the window's width     | the kit's spacing, lead size, target and text floor                                                              |
| `apps/web/src/game/liveCard.css:60` (`8px`, `3px`)                                                                                                                               | a season icon's least size                                        | 0.5 rem, 0.2 rem                                                                                                 |
| `apps/web/src/game/liveCard.css:75` (max-width 959 px; `100cqw`, `15vw`, `100svh`)                                                                                               | the phone card's cells from the box and the window's height       | the same cell as everywhere (above)                                                                              |
| `apps/web/src/game/liveCard.css:89` (max-width 959 px and max-height 568 px)                                                                                                     | a low phone hides the tap hint                                    | none: the hint shows; kit wish                                                                                   |
| `apps/web/src/game/seasonsOverview.css:64` (min-width 960 px)                                                                                                                    | the overview beside the waiting room                              | `:root[data-sk-view='desktop']`                                                                                  |
| `apps/web/src/game/watch.css:67` (max-width 959 px; `100cqw`, `100svh`, `1rem`)                                                                                                  | the phone's watched cards from the box and the window's height    | `:root[data-sk-view='phone']`, 1.75 rem cells, the kit's body size                                               |
| `apps/web/src/host/host.css:50`, `:116` (max-width 959 px)                                                                                                                       | the phone console's order                                         | `:root[data-sk-view='phone']`                                                                                    |
| `apps/web/src/host/hostLobby.css:20`, `:33` (`@container page`, 48rem)                                                                                                           | the host lobby in two columns                                     | `:root[data-sk-view='desktop']` (the first rule's columns were overridden by the second and are gone)            |
| `apps/web/src/league/league.css:104`, `:107` (`@container`, 34rem)                                                                                                               | the board's figures under the name on a narrow page               | `:root[data-sk-view='phone']`                                                                                    |
| `apps/web/src/league/league.css:136` (min-width 640 px)                                                                                                                          | four league figures in a row                                      | `:root[data-sk-view='desktop']`                                                                                  |
| `apps/web/src/quicktest/quicktest.css:38` (min-width 640 px), `:89` (min-width 960 px)                                                                                           | the test choices and the seed check side by side                  | `:root[data-sk-view='desktop']`                                                                                  |
| `apps/web/src/shell/shell.css:43` (min-width 960 px; `:47` `100dvh`), `:66` (`container: page`), `:69` (`@container page`, 48rem)                                                | a live screen one window high; the page container                 | `:root[data-sk-view='desktop']`, the kit's `--sk-visible-height`; the container is gone                          |
| `apps/web/src/shell/dock.css:59`-`:65` (`--sk-dock-height: 100px` on the result)                                                                                                 | the result's strip at the kit's low height at every window height | none: the kit's strip height; kit wish (as before)                                                               |
| `apps/web/src/game/wideCards.css:59` (`var(--cell-floor, 1rem)`), `:104`                                                                                                         | the own card's 16 px number floor, the watched card's 14 px       | the kit's text floor on every card                                                                               |
| `apps/web/src/game/wideCards.css:80`-`:83` (`calc(hit - 2px)`)                                                                                                                   | 42 px own cells under the chat strip (K18)                        | the kit's 44 px target                                                                                           |
| `apps/web/src/game/wideCards.css:135`, `apps/web/src/game/arenaCards.css:238` (`8px`)                                                                                            | a season badge's least size                                       | none (0.32 of the cell, at the ring's corner, 2026-12-14)                                                        |
| `apps/web/src/game/arenaCards.css:74` (`6px`), `:162`-`:163` (16 px), `:168` (14 px), `:192`-`:193` (7 px)                                                                       | a season icon's room, the check badge, its text, the hint dot     | 0.375 rem, the kit's badge floor, the kit's text floor, 0.4375 rem                                               |
| `apps/web/src/game/arenaLook.css:150`, `:181`, `:189`, `apps/web/src/game/arenaStatus.css:78`, `apps/web/src/host/hostPatterns.css:49`, `apps/web/src/typeScale.css:52` (`14px`) | text at least 14 px                                               | the kit's text floor (`--sk-floor-text`)                                                                         |
| `apps/web/src/typeScale.css:20` (`clamp(1.5rem, 1.1rem + 0.9vw, 1.75rem)`)                                                                                                       | the page title from the window's width                            | 1.4 of the kit's lead size                                                                                       |
| `apps/web/src/game/ball.css:30` (`clamp(8rem, 30vw, 11rem)`), `:80` (6 px)                                                                                                       | the stacked ball from the window's width; the speed bar's height  | 4 of the kit's title size; 0.375 rem                                                                             |

**Kept, and why** (the final `rg` over `apps/web/src` for `@media`, `@container`, `matchMedia`, `innerWidth`, `innerHeight` and `ResizeObserver`):

- `apps/web/src/shell/Header.tsx` `foldBelow={960}`: the kit's choice.
- `apps/web/src/shell/shell.css` `--sk-dock-strip-height: 150px` (and 100 px on the final result, `dock.css`): the kit's choice.
- `apps/web/src/shell/dock.css` `.sk-docked[data-sk-view='phone']`: the kit's own phone view on its docked screen.
- `apps/web/src/motion.css` and `apps/web/src/useReducedMotion.ts` (reduced motion), `apps/web/src/shell/shell.css` and `apps/web/src/thinScrollbars.css` (hover, fine pointer, forced colours): not a size.
- `apps/web/src/game/useSettle.ts` (`ResizeObserver`): a moved watched card fades in at its new place; it sets no size.
- Tests that stub `matchMedia`, `innerWidth` and `innerHeight` to give the kit's hooks a window.

Not in that list and kept, for the owner's word (docs/MORNING.md): container units used as lengths inside a box, never as a switch (`ballFlight.css`: the ball's room beside the drum and "Last numbers"; `wideCards.css`: a watched card's column, a fifth of the card at most; `arenaCards.css`: a season badge's room in its cell; `arenaRain.css`: the fall's path), and one content check that chooses words, not sizes (`PatternsLine.tsx`: the patterns line shows only where it fits; the cut's names are the kit's `useWholeItems`, two lines, since 2026-12-17).

### Watched cards (decision of 2026-12-08, late evening)

The four watched cards (a spectator's and a player's who is out) did not fit the owner's window under the chat strip on the one scale alone: at 1278x629 they needed 400 px in a column of 319. Two changes, the same at every size, close it:

- **No B I N G O row on a watched card.** Its balls carry the column colours (`CardGrid` `letters`, `apps/web/src/game/WatchCards.tsx`). The own card keeps its row.
- **A watched card's numbers take the general text floor, 14 px** at the normal root. Since K155 (2026-12-08) every card number does (the kit's `--sk-floor-text`, `apps/web/src/game/wideCards.css`). The floor only matters where the space is tight; at larger sizes the numbers are as large as before.

Measured (`e2e/playColumns.spec.ts`, which asserts that the cards fit at every size it covers), on the one scale of the evening and on the kit's fit since K155 (2026-12-08; since 2026-12-09 the arena grows with the fit, so the cards grow on larger windows: 472 px at 1920x950, the old column in the table below was measured before that):

| Window, under the chat strip | Cards, one scale | Cards, kit's fit | Column (kit's fit) |
| ---------------------------- | ---------------- | ---------------- | ------------------ |
| 1278x629                     | 312 px           | 317-318 px       | 318 px             |
| 1280x720                     | 325 px           | 330 px           | 409 px             |
| 1366x768                     | 330 px           | 330 px           | 417 px             |
| 1920x950                     | 392 px           | 330 px           | 599 px             |
| 1915x1008                    | 392 px           | 330 px           | 657 px             |

The balls stay round and at least as large as their numbers (`e2e/roundCells.ts`).

### The four screens that scrolled at 1024x600 (probe of 2026-12-10)

The sweep on `0ed559b` found four website screens that scrolled at 1024x600 and the default font (website-results-player, website-results-divider-player, website-spectator-4, website-interlude-spectator). Reproduced as the sweep does (website embed with the docked chat strip: box 337 px high, 387 on the result), the causes and Bingo's own fixes, none of them a game size rule (K155):

- **The head row stays 44 px.** A 24 px "Match settings" and a 24 px "Winner's card" switch (min-height, or a negative margin around a 44 px box) closed the result screens, but the sweep's own small-control rule flags a control under 44 px (129x28), and the negative margin makes the control overlap the columns and be cut by the root (Sweep 48530256684 and two narrowed runs). Bingo declares no intended target sizes (`e2e/acceptance/kitSweepParts.ts`), and none was declared without the owner's word. The results screens at 1024x600 passed without the rules in the narrowed run of 2026-12-10 (kit v0.60.2).
- **The watched cards** have no padding, a gap of 1 px between their rows and between head and rows, and the own card's padding is a quarter step (`wideCards.css`). That gives the spectator at 1278x629 the pixel it lacked (the floor "4 cards in sight" counts a card cut by 1 px as out). **Not closed at 1024x600** (website-spectator-4, website-interlude-spectator; see "The scroll rule of 2026-12-10" below for what is closed and what is not): the cards' column is 331 px of content in a box of 282 at the fit's floor of 0.6 (`data-sk-fit="scroll"`). A cell below 1.45 of its number's size was tried (1.3, 1.35) and refused: two digits at the text floor are 1.4 of the type size wide, so the ring and the ball no longer hold them (`e2e/roundCells.ts` fails).
- **The arena measures its own box** (`self`, `WideArena.tsx`) and `.wide-grid` kept 2 px free at the bottom (`wideBase.css`; gone again with the scroll rule below, the columns no longer scroll), as on v0.60.1: with the arena measuring the docked box the probe found the standings column past the root's edge in the standalone spectator (clipped fitted root, 3 sizes), and with `self` the narrowed sweep passed 9 of 9. The host console measured the docked box again (kit v0.60.2, §28) until 2026-12-13 ("Whole rows from the kit" below).

## The scroll rule of 2026-12-10

Owner decision of 2026-12-10, after his test on a Windows display at 150 % (Chrome maximised, the preview's
bar on top; 1280x630 and 1279x663): the spectator's column of four watched cards had a scrollbar of its own
and its top line was cut, the host console's middle box scrolled and lost its first line, the standings'
"Out of the match" lay half under the "More below" sign, and the small drum overlapped "Last numbers".

**The rule.** Only a ranked list may scroll inside its own box, with the kit's "More below": the standings,
the final placement, the match log, the open match's list of players and the lobby's list of matches. Nothing
else scrolls and nothing is cut: not the watched cards, not a middle box, not a row of controls, not a text.
A "More below" sign never covers a heading or half a row: the visible part of a list ends at a whole row
(the kit's whole rows, `useWholeRows` or `<ScrollBox wholeRows>` of `@seasonal/kit/react`, kit v0.62.0: the
box's bottom border widens by what is left of a row; a heading is never the last thing shown). The four watched cards stay in sight (decision of 2026-11-28). Room
is found by distributing it (columns from their content, the kit's fit, tokens), never by a scrolling box or a
size rule of the game's own (K155), and never under the 14 px text floor or the 1.45 cell ratio.

**How it is checked.** `e2e/acceptance/noScroll.ts` lists, on the page as it stands, every box that scrolls and
is no declared ranked list, the page itself, every text or control that an ancestor clips (a font box may
stand over a tight line box by 12 % of its height, a control by 1 px), a half row or a heading under the sign;
`e2e/ownerView.spec.ts` plays complete matches with bots and runs it in every phase, as player (in), player
out, spectator and host, at the owner's view (the preview page with its bar, device pixel ratio 1.5, 1280x630
and 1279x663) and at 1024x600, 1280x720, 1366x768 and 1920x950 (docs/HOW-TO-CHECK.md "The owner's view").

**What changed for it.**

- The columns never scroll (`wideBase.css` `.wide-col`; `WideArena.tsx`, `WideConsole.tsx` no longer use a
  `ScrollBox` for a column). Without the old scroll the kit's fit measures the part's natural height, so
  `.wide-grid` lost its 2 px bottom margin (it kept the parts from being flush and the fit went to 1.5).
- **Four watched cards in one row where the column holds them** (`wideCards.css`, the cards' own auto-fit grid, see
  `.watch-cards`; first a script, `useCardsAcross.ts`, replaced on 2026-12-11, see "The intermittent scroll of
  the timed royale" below): the cards' column is two cards wide at least (`--watch-pair-w`) and four wide at most
  (`--watch-quad-w`); when the free width reaches four cards the four stand in one row, half as high, so they
  stay in sight on a low window. At 1280x630 and 1279x663 at 150 % that is the case (a card is 134 px, four are
  543 px, the column is 539 to 580 px); at 1024x600 the standings need 378 px and the column holds two cards
  across, two rows. The browser places them (auto-fit with the card's least width), not a width of Bingo's own; a column
  between three and four cards may show three and one. `--pause-news-w` (26 steps) is the news column's width, without own or followed
  card, so that the cards' column takes only what is left; the column is never under its content.
- **The phone's result puts the own place and the own cards first** (owner answer of 2026-12-15; `MatchScreen.tsx` `OwnResult`, `.arena-own`): above the final placement stand the player's own place and, if they were still in at the end, their own cards; a player who was out sees their place there and the watched cards stay under the list. The "You're out… Watch" block stays as it is. The desktop columns are unchanged.
- **Standings and the final placement end at a whole row** (the kit's `useWholeRows`); the host console's right column
  is as wide as its widest row too (`wideColumns.css`), so "out in cut 2 · 105 pts" is never cut.
- **The recap's head is the title alone**; its buttons stand with the dots under the cards, and the lead of a
  card (the cut's count) stands in the card (`Interlude.tsx` `CompactRecap`), so the longest title no longer wraps
  beside the buttons. A card is as high as its own lines: only the current card stands in the layout, with no
  fixed or least height, so the climber's card, one row with no sentence repeating it, has no empty bands (owner
  answers of 2026-12-15).
- **The own card's cell is never under the kit's 24 px pointer target** (`--sk-min-target`, which the fit
  keeps) instead of the 44 px of a button (`wideCards.css`, `wideColumns.css`): at the fit's floor the card then
  fits the box's height (it was 284 px in 262 at 1280x630 at 150 %). Buttons keep their 44 px.
- **The link row between rounds** (the call, the match log) stands under the standings, whose list takes what is
  left, not under the news column (`WideArena.tsx` `Right`, `WideConsole.tsx`).
- **The host's middle column**: the hint under "Draw next" has no 1 em margin (30 px), so the abort row is
  whole (`wideBase.css`).
- **The open match fills the window** (`.fit-window` on the waiting room and on the host's open console): the
  joined players are the one list that scrolls (`PlayerPills.tsx`), the host's controls stand close and the
  abort row is one line (`hostLobby.css`).
- **A watched card's rows touch** (a gap of 0 in the card, 1 px between the two stacked cards): the ring of each
  ball is inside its cell, so the balls stay apart.
- **The log link stands under the standings** in a round too (`WideArena.tsx` `Right`; on the host console
  under the controls, `WideConsole.tsx` `Round`), so the left column holds the machine, "Last numbers" and the
  patterns whole.
- **A classic round's prizes stand in columns** (`wideBase.css` `.prize-rows`: as many as the column is wide,
  each at least 18 steps) with 2 px of padding, so the list is as low as it can be.
- **"Last numbers" has the room of its caption** (`ballFlight.css` `--last-cap-h`, `--last-row`): the caption's
  line was shorter than its 14 px text and the row's height did not count it, so the caption lay over the drum
  at 1280x630 at 150 % (measured: caption top 181.5, drum bottom 183.0). `noScroll.ts` has a rule for it.
- **The final placement's column is wider** (`wideColumns.css` `.wide-grid--result`, 1.7 fr): a scroll box's
  own width does not count into a `min-content` track, so "out in cut 2 · 120 pts" was cut at 1024x600.
- **Short texts in the host's controls** ("Numbers are drawn every 5.5 seconds." with the mode switch right
  under it; "Round 2 starts after the pause." for the early start) and a space, not a step, between the
  sections of the host's left column (`wideBase.css`), so a timed match's pause fits 1024x600.
- **The standings' least height is the smaller of 10 rem and 10 steps** (`wideBase.css`): scaled by the fit
  alone it grew with the fit above 1 and pushed the aside out of the window.

## The intermittent scroll of the timed royale (found 2026-12-11)

**What it was.** In the owner-view check of `royale-timed` the cut player's window at 1280x630 (bar, 150 %)
showed 49 px of scroll (and 82 px at 1279x663) with the cards' numbers clipped, in some runs only. With the
check's trace (`diagnose`, `e2e/ownerViewPages.ts`) the finding read `fit=1.08 root=359/310`, one watched grid
mounted and no recap. Reproduced on a held timed match (`trans.mjs`, one sample per 300 ms, the match's own
balls every 5.5 s): the kit's fit and **Bingo's own count of cards in a row** (`useCardsAcross.ts`, a
`ResizeObserver` on the column) swung against each other with every ball. At fit 0.6 the column (544 px)
holds four cards across (grid 138 to 153 px high), content fits, the next fit (which the new ball's event
number triggers) goes to 1.08; at 1.08 the column is 473 px, the count flips to two by two (grid 311 px), the
page is 49 px over its box until the next ball's fit, which measures two by two, goes back to 0.6, and so on:
about 3 to 6 s per half turn. A run met it only when its check happened to land on the 1.08 half. Cause: the
arrangement was decided in script after the fit had measured, and depended on the scale it was about to
change (`useCardsAcross.ts:40`, `column.clientWidth + 1 >= 4 * card + 3 * gap` with `--watch-card-w`, the
card's width at the current scale). The same dependence is why only the timed match showed it: its pause and
round change on their own while the check is looking.

**What was done.** First a container query, then (owner's word of 2026-12-11: no width of Bingo's own, K155) the cards' own
grid (`wideCards.css`, `repeat(auto-fit, minmax(var(--watch-card-least), 1fr))`, below), so the arrangement is
tries: four across wherever the column holds four cards at their least width, which happens at the lower
scales; where the fit would go higher the column is narrower and the cards stand two by two, and the fit
settles at the highest scale where the page fits. The script and its hook are gone. Measured on a held timed
match after the change: 0.91 stays 0.91 over five balls and the change from a round to its recap, 311/311,
no scroll; the five windows and 1024x600 clean (`ovone`).

## The watched cards' head and the declared lists (decision of 2026-12-11)

**The head of a watched card** is the place and the name alone ("#1 bot-10"): the standings beside it show the
points, so the head drops "pts" (`WatchCards.tsx`). "1 to go" was a badge on the card's first head line until
2026-12-16; its place today: "The watched cards, rebuilt", below.

Measured on 2026-12-11, with the head on one line, at 1024x600 (grid box 290 px, the four cards in two rows): the usual head (short names, no badge)
277 px; 16-character names 277 px; 12-character names with a badge on all four 277 px; 20-character names
with a badge on all four 307 px, so a head of two lines (17 px more than the box holds; names that long are
the worst case, longer names wrap and are never cut). At the owner's view (bar, 150 %) the four stand in one
row: 1280x630 usual 138 px, worst 153 px of 264 px; 1279x663 worst 153 px of 297 px.

**Declared lists.** Two more lists may scroll inside their own box, with the "More below" sign ending at a
whole row: the lobby's list of matches (`LobbyScroll.tsx`: "My matches" and the match cards under the heading;
the cards and the open match's rows end whole) and the waiting room's / open match's list of players (`.waiting-players`). Both are
declared in `e2e/acceptance/noScroll.ts` (`RANKED_LISTS`: `.lobby-scroll`, `.waiting-players`); on a phone
the page scrolls as before. The box is `position: relative` so that the rows' visually hidden status texts
scroll with it and do not add height to the window's own area.

## The kit's early note of 2026-12-11 (v0.60.3 run), checked on the tree

The kit named three causes in Bingo; each was measured before anything was changed (held royale match,
round 2, 1024x600, fit 0.6).

- **a) spectator's four cards 3 px over at the floor, px floors in `wideColumns.css`**: does **not** hold in
  the states measured (grid 277 px in a box of 337, no scroll; worst case with 20-character names 307 px, see
  above). The 4 px and 8 px parts of `--watch-cell-size` and `--watch-card-w` were px, though: they are now
  `--cell-ring` (0.25 rem) and `--card-pad` (0.5 rem), set in `wideBase.css` and used in `wideColumns.css` and
  `wideCards.css`.
- **b) the ball machine's `overflow: visible` (`ballMachine.css:39`)**: holds, by little: the drawing's soft glow
  (`BallMachine.tsx:196`, an ellipse whose top edge is 4 drawing units above the viewBox) reached 0.9 to 1.4
  px past its box. The box now clips (`overflow: hidden`); what is cut has no colour left.
- **c) the own card's cells 35 px (`OwnerCard.tsx:207`, `owner-cell-*`)**: holds: 35 x 35 at 1024x600, under
  the 44 px target; the kit allows 24 px in a dense list only and the own card is not one. Owner decision of
  2026-12-11: the cells are 44 px (`--cell-least: var(--sk-floor-target)` in `wideCards.css`, the card's width
  tokens in `wideColumns.css`). The card is 22 px higher, so its rows touch (`row-gap: 0`) and the feedback line
  is 1.1 high; it fits 1280x630 at 150 % (the tightest window, fit 0.6, column 262 px) and the other five
  windows. On the final result the card's heading and the 44 px "Winner's card" button stand on one row (the
  heading wraps beside the button, `arenaCards.css` `.result-card-head`): a line above the button left the
  column 7 px short at 1280x630 at 150 %. The whole-row cut (`useWholeRows`) now leaves a row out when a
  heading would begin inside the fade's band under it (the final placement's "Out of the match" lay 2 px
  under the sign at fit 0.88).

## The kit's list of v0.60.3 and the container query (2026-12-11)

The kit's early note on its sweep of Bingo (690 findings) named four causes in Bingo and a size rule of Bingo's
own. Each was checked on the tree before it was changed (K169 4).

- **a) spectator-4 at 1024x600, 3 px over at the floor (`wideBase.css:56-62`, `wideColumns.css`)**: not seen
  on this tree: the watch grid is 277 px at the floor in a box of 337 (usual names), 307 with 20-character names
  and a badge on all four (the worst case, above). What the note names are px parts: the 4 px and 8 px of the
  cards' width tokens, now `--cell-ring` and `--card-pad` in rem (`wideBase.css`).
- **b) the ball machine cut (`ballMachine.css:39`)**: the drawing's glow reached 0.9 to 1.4 px past its box; the
  box clips now (`overflow: hidden`); see the note of 2026-12-11 above.
- **c) owner cells at 35 px and the log link at 24 px**: both held (35 x 35 at 1024x600; the link's
  `min-height: var(--sk-min-target)`, `widePanels.css`). The cells are 44 px (above); the link keeps the 44 px
  of `--sk-hit-target` (the override is gone). 24 px is the kit's only inside a dense list.
- **d) the patterns line cut (`PatternsLine.tsx`, `widePanels.css`)**: held: the line was one nowrap line that a
  script showed where it fitted, measured on a window resize alone, so a larger fit cut it. As a wrapping line it
  cost 30 px at the floor (1280x630 at 150 %), as an ellipsis the check calls it cut. It is **gone**: the round's
  patterns are in the left column's list of patterns on every round screen. (Owner's question in
  docs/OPEN.md: say so if the line should come back somewhere with room.)
- **Bingo's own size rule: `@container watch-column (min-width: 540px)` (`wideCards.css`)**: removed. The watched
  cards' grid is `repeat(auto-fit, minmax(var(--watch-card-least), 1fr))` (`wideCards.css`,
  `--watch-card-least` in `wideColumns.css`: five cells at the text floor with the cell ratio, the ring, the
  padding and the gaps): the browser places as many cards in a row as the column holds, the cards shrink to
  the column, and the kit's fit sees the arrangement at every scale it tries. Measured at 1280x630 at 150 %: four
  across, fit stable over the balls and the change of phase.
- **`self: true` on the arena**: removed with v0.60.3 (kit-adoption §29) and **put back on 2026-12-12**: the
  Sweep 48934205020 found the standalone screens' standings column 29 px past the root's right edge at fit 1.5
  (the root is narrower than the box in the standalone game; the fit measured against the box saw room), and
  `playerFit` failed once on CI with a sideways scroll at 20 px. With `self` the narrowed sweep of six
  standalone screens at three sizes showed nothing but the ball machine's glow (below). Kit finding in
  docs/MORNING.md. Tried without it again on v0.63.0 (2026-12-14) and put back the same night: the watcher's
  grown pattern list scrolled the page (kit-adoption §34).

## What changed on 2026-12-12 (kit v0.60.4)

- **The sign is the box's own bottom border.** `useWholeRows` takes the box's whole height as the room
  (`offsetHeight`) and cuts at the last row that stands whole above the strip; the rule about a heading
  beginning under the sign is gone with the strip (nothing lies under it). The cut is written in the next
  frame, so the ResizeObserver that sees the list's own size never loops. The rank pin (`Standings.tsx`) turns
  itself off when the list scrolls only because the pin is on, so a resize sequence ends as a fresh load does.
- **A watched card's head is two lines** (2026-12-14): figure, place and the "1 to go" badge, then the name over
  the card's whole width, so at least 10 characters stand (owner rule of 2026-12-14); past that an ellipsis, the
  whole name in the head's `title` (`watch.css`). The card is never narrower than its cells at
  the fit's cell size (`--watch-card-least: var(--watch-card-w)`): at a large fit a card at the text floor's
  width held cells that lay over the next card.
- **The fit's signature carries the log's count** (`view.banners.length`, arena and console): "Whole match log
  (n)" (44 px) comes with the view at the landing, after the server's number, and a fit made before it stayed
  45 px too large in rounds 2 and 3 (owner view, `in`, 1280x630 at 150 %).
- **The ball machine's stage glow** lies inside the drawing's viewBox (`ry` 100, not 104): its top edge was 4
  units above it, 0.9 to 1.4 px past the box in the probe's measure.

The final grep of `apps/web/src` for `@container`, `@media`, `matchMedia`, `innerWidth` and `innerHeight` finds only
`prefers-reduced-motion` (`motion.css`, `useReducedMotion.ts`), `hover`/`pointer` (`shell.css`,
`thinScrollbars.css`) and `forced-colors` (`thinScrollbars.css`). Fixed px left in the CSS are hairlines
(1 px borders and gaps, 2 to 4 px rules, 6 px offsets of a badge) and two kit tokens for the chat strip's height
(both in `shell/shell.css`, 100 px and 150 px, the kit's `--sk-dock-strip-height`); none is a size
rule of a screen.

## The season mark on a watched ball and the draw's refits (owner decisions of 2026-12-12)

**The season mark** on a watched card's ball (`components/SeasonShape.tsx`, `game/wideCards.css`) was a
speck: the number nearly fills a ball of 25 px and the old rule gave the badge the room beside it (2.8 px
measured at 1280x630). It is now 0.32 of the cell (8.1 px there), a solid one-colour shape on the season's
colour: Spring four petals, Summer a sun, Autumn a leaf, Winter a snowflake of three bars (the kit's drawings
turn into specks at that size). Its centre is the ring's 45 degree point pushed 0.07 of a cell outward, into the
empty corner of the square cell (the digits leave 0.25 of the cell above them, so inside the ring a third of a ball
would touch them: 1.3 px at 1280x720). Size and offset are shares of the cell (`--cell-size`), never of the window.
`e2e/seasonIcons.spec.ts` measures the badge against the digits' ink (canvas metrics) and lets it stand 0.08
of the cell past the cell's top and right only. Since 2026-12-14 this is the one placement of every small
read-only card (`game/arenaCards.css`), phone and result cards included: beside the number a small cell had no
room, and the mark stood against the digits.

**The fit and a draw.** The arena's and the console's fit signature (`game/fitSignature.ts`) reads the landed
view, not the server's seq: a draw arrives one flight before its ball lands, and the refit it caused (the kit's
fit costs about 300 ms of style work in a production build at 1280x630, 1.5 pixel ratio) froze the drum and the
rolling ball at the start of every draw. The draws count only up to the five of "Last numbers", where the row
stops changing the layout. Measurements: docs/MORNING.md "The ball draw".

**What a draw may not change.** Between two signatures nothing refits: the kit fits again when its box changes size,
not when content inside it grows. So a part that a draw can widen holds its width beforehand (played match of
2026-12-14, the standings ran up to 18 px past the arena): a rolling number stands as wide as its final value
(`CountUp`); and in the standings, where only the top rows and the own one are listed, the names' and points' least
widths come from all players (`Standings.tsx` `rowFloors`), because which of them are listed changes and the font's
digits are not one width. What comes and cannot be given room beforehand is named in the signature instead: a
pattern's first completion (its "first" line can wrap), and in the console whether the recap is there (the wait for
the next round can stand before it).

## The watched cards, rebuilt (owner decision of 2026-12-16)

Every earlier repair and what followed it: docs/notes/watched-cards-history.md. The sections above that describe
`--watch-card-least`, `--watch-pair-w`, the `auto-fit` grid and the two-line head are history.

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

## Left for the owner

Listed in docs/MORNING.md.

## Where a part stops shrinking or growing (kit K171, 2026-12-12)

Kit HANDBOOK "Where a part stops shrinking or growing": every rule that lets a part shrink or grow states where it
stops, big enough to read as itself or not shown. The kit's own parts (the fit 0.6 to 1.5, scaled text, header, strips,
"More below") are in the kit's table. `u` is one root-font step times the fit (`wideBase.css`). Read from the CSS; the
values are not measured. Fixed sizes (the narrow machine, the phone's watched cells) do not shrink or grow and are not
listed.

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
| The final placement's list (`components/FinalPlacement.tsx`, the kit's least rows) | takes the column's height          | never under 7 places (a result without an own card gives it the whole column)                                                                                                    |
| The host result's prizes (`host/WideConsole.tsx`, the kit's least rows)            | take the column's rest             | one row of prizes in sight at the fit's floor; the rules line, the buttons and the log link stay whole                                                                           |
| The result card's heading (`game/ResultCard.tsx`)                                  | two lines                          | "round N" and "out in cut N" never break; a winner's name has a line                                                                                                             |
| Standings (the kit's least rows)                                                   | takes the column's rest            | 3 rows, group line, "More below"; fewer only at the fit's floor; rows scroll                                                                                                     |
| Final placement (the kit's least rows)                                             | takes the column's rest            | 7 places whole, or all where there are fewer; the fit counts it                                                                                                                  |
| Classic result's prizes, player (`game/WideArena.tsx`, the kit's least rows)       | gives way at the fit's floor       | 3 prizes; the fit counts all of them first, then the list scrolls in its box                                                                                                     |
| Season icon in a cell (`arenaCards.css`, `liveCard.css`)                           | with the cell                      | 0.875 rem to 1 rem (phone 0.5 rem to 0.8 rem)                                                                                                                                    |
| Season badge on a small card's ball (`arenaCards.css`)                             | with the cell                      | 0.32 of the cell (phone 0.28); no least size                                                                                                                                     |
| Season name on the drawn ball (`arenaLook.css`)                                    | the icon stands in on a small ball | the name from 88 px of ball, at the text floor                                                                                                                                   |
| "Away" summary (`wideBase.css`)                                                    | scrolls in its box                 | at most 40 % of the screen                                                                                                                                                       |
| Own cards, lobby cards (`liveCard.css`, `game.css`)                                | columns by the width               | at least 19 rem and 20 rem (32 rem wide), never wider than the box                                                                                                               |
| Start tiles and prize grid (`host/host.css`)                                       | columns by the width               | at least 11 rem and 9 rem                                                                                                                                                        |
| Own cell on a phone (`liveCard.css`)                                               | with the lead font                 | never under 44 px                                                                                                                                                                |

**Without a stop point today** (defects of their rules; docs/BACKLOG.md):

- The "Final placement" list (`wideBase.css`, `min-height: 0`): squeezed to any height, and long names push the points
  past its edge.
- The season badge on a small card's ball (`arenaCards.css`, 0.32 of the cell): no least size.

## The drum, larger (owner decision of 2026-12-12)

At 1280x630 at 1.5 the drum was 59 px and the rolling ball 5 px: the roll could hardly be seen. The drum's diameter
`--g` (`arenaLook.css`) was 3.75 units (a unit is the fit's `--u`), 1.25 less for each pattern beyond five. The ask was
5 units. Measured per size and screen (`reports/logs/fitcheck.ts`: drum, fit scale, scroll, the left column's box
and content; a royale of 12 bots, round 1 with four patterns, round 2 with five):

| `--g`                        | 1280x630 round 1                    | 1280x630 round 2                                    | 1024x600                 |
| ---------------------------- | ----------------------------------- | --------------------------------------------------- | ------------------------ |
| 3.75 (before)                | fit 0.98, drum 59 px, clean         | fit 0.98, drum 59 px, clean                         | fit 0.6, drum 36 px      |
| 5 (asked)                    | fit 0.98, drum 78 px, **9 px over** | **fit 0.6**, drum 48 px                             | fit 0.6, drum 48 px      |
| 4.5                          | fit 0.98, drum 71 px, clean         | **fit 0.71**, drum 51 px                            | fit 0.6, drum 43 px      |
| 4 with five patterns         | fit 0.98, drum 63 px, clean         | fit 0.98 but the root **31 px over** in 2 of 4 runs | fit 0.6, drum 38 px      |
| **4.25 (four), 3.75 (five)** | fit 0.98, drum 67 px, clean         | fit 1.08, drum 65 px, clean                         | fit 0.6, drum 41 / 36 px |

The left column holds the drawing, "Last numbers", the speed-window line and the patterns whole, and the kit's fit
lowers the scale of the whole screen when it does not (5 units: a third of the screen's size in round 2). A root a
few pixels too high makes the docked main box scroll, and its own strip (22 px) then shrinks it further: that is how
4 units with five patterns went 31 px over in two runs of four, so the rule leaves a margin. **The rule is 4.25
units with four patterns or fewer, 3.75 with five, 1.25 less for each pattern beyond five (2.5 at least).** The
rolling ball (`14/330` of the drawing) is 5.7 px at 1280x630 in round 1 (5.0 before), 6.2 px at 1279x663, 3.5 px at
1024x600 (fit floor 0.6); round 2 has the old drawing size at a given fit. The price: the standings list at
1280x630 in round 1 shows 3 whole rows (4 before). Beyond this the drawing needs a shorter column (a drawing cropped
to the drum, or fewer lines under it): a design question, not a size.

## The drawn ball grows as it rolls, and "Last numbers" holds five places (owner decision of 2026-12-12)

- **One ball all the way.** The drum's balls are about 6 px at 1280x630, too small to follow. The drawn ball is now the
  real ball (`CurrentBall`) from the outlet on: it leaves the drum at the drum balls' size (`--ball-from`, 0.12 of
  the big ball), grows along the tube (0.2, 0.32, 0.5, 0.72 at the tube's end) and arrives in its place at full
  size (`ballFlight.css`, keyframes `ball-fly`, the old tube points of the small ball). `ArenaBall` no longer
  draws the small ball (`machine-drop`) beside the drawing; on a phone it stays as it was.
- **Outside the fit's measured flow.** Only `transform` and `opacity` move, on an element whose layout box is its
  place, so no box changes and no refit starts. The ball may pass the machine's box while it flies (it crosses the
  caption of "Last numbers" for a moment). Reduced motion: the kit switches the animation off, the ball is in place.
- **Five places from the first draw.** `LastNumbers` draws five outlines (`last-places`, `aria-hidden`, a layer under
  the ticker, not children of it: the play-throughs count the ticker's children) of the balls' size; the ticker lies
  over them in the same five columns, and a filled place is hidden. The row's size never changes while it fills, so
  `fitSignature` no longer reads the draws' count (the cap at five is gone). Not on a phone, where the balls are
  tags that wrap.
- **Measured** (production build, 1280x630 at pixel ratio 1.5, draws 1–8): no refit at the arrival or the landing in
  any draw (0 changes of the fit scale in 16 draws over two matches), median frame 16.7 ms, worst 83 ms
  (the table is in docs/MORNING.md).

## No gap between the big spot and "Last numbers" (owner decision of 2026-12-12)

A number is in the row at the moment it leaves the big spot. The big spot takes the next draw as soon as it arrives
(the ball's feed, `useLanding`), while the row holds the landed draws; so while the next ball is on its way the row
also shows its own newest (`LastNumbers` `onTheWay`), which the big spot no longer shows. The draw on its way is
never in the row (01 §6). Before, the number was in neither place for one flight (2.2 s; times in docs/MORNING.md).

## Whole rows from the kit, and what the played match showed (2026-12-13, kit v0.62.0)

- **Whole rows are the kit's** (K173): Bingo's own `useWholeRows.ts` is gone; the standings, the waiting players
  and the lobby use the kit's hook, the final placement and the match log `wholeRows` on the `ScrollBox`; the
  group and divider rows carry `data-sk-row="head"`.
- **A rolling number never leaves the way between its two values** (`CountUp.tsx`): a frame time older than the
  roll's start had run the ease-out backwards ("-9864 pts").
- **A column counts what stands in it.** The console's columns and the left column between rounds have their
  content as their least, and **every grid between a column and its words reports them** (one rule in
  `wideColumns.css`): the stacks of `packages/ui` and the recap's and the result's grids say `minmax(0, 1fr)`, and a
  panel's `min-width: 0` in a column that is a grid hid it too. "Top of the round" ran into the standings, the final
  placement's points were cut and "Start next round now" stood out of its button (docs/notes/repair-audit-2026-12-13.md
  §1).
- **A ranked row reports the width it takes** (`wideBase.css`): a browser leaves a `flex-basis` out of a row's
  smallest width, so the rank number has a least width too, and "N pts" never breaks at its space. A row had
  reported up to 56 px less than it took.
- **The host console measures its own box** (`self`, `WideConsole.tsx`), as the arena does. Standalone, nothing
  around it clips or scrolls, so the kit measured against the page and did not see the overflow behind the page's
  padding: the fit stayed at 1.5 and a grown "Patterns reached" made the page scroll.
- **The console's standings column counts for the fit** (`WideConsole.tsx`): the arena's width gauge, so three
  columns wider than the window settle the fit smaller. Its buttons keep their words on one line (`wideBase.css`):
  wrapping, "Start next round now" was squeezed to a word a line beside the recap.
- **Held by** `e2e/playerFit.spec.ts`: no standings row is wider than it says; the console fits again, without
  page scroll, when the pattern list grows; and between rounds with long names its buttons stay one line, its
  controls' column says it is as wide as its widest button, and nothing stands over the standings or past the
  window.
- **The final placement's points** were cut by three rules in a row: the kit's `.sk-result` is a size container
  (`frames.css`; `wideBase.css` takes that back), its first part has one `minmax(0, 1fr)` column and `results.css`
  gives the list the same (both under the one rule above); its "N pts" stays together.
- **The fit runs again when a column gets wider or higher** (`fitSignature.ts`): the stage (the final's out rows
  name their cut and points), a further digit of the widest points, a pattern's first "+1 more".
- **A taken pattern's "first: <name>"** stands after the points while the whole note fits, else on a line of its own
  (`arenaStatus.css`); it never breaks at "first:" or inside a name, only between two names of a tie
  (`matchSide.css`, `.pattern-first-name`).
- **The host's result stands in two columns** (`wideColumns.css`): the placings, and beside them the prizes and the
  log. The plain console's `.host-end` spans every column (`host/host.css`); there it gave rows across the whole page.
- **"Waiting for the first number"** has a close padding on the wide screens (`arenaLook.css`): it lay over the
  host's controls.
- **The news column between rounds is never under its content** (`wideColumns.css`): it was 26 steps of the
  scale, and the recap's text stays larger than the steps once the fit is under 1, so "Top of the round" lay under the
  watched cards (at 1150x663 by 77 px). A `min-width` of 26 steps did not mend it: it lets the content run past the
  column. The column's track is now `minmax(min-content, 26 steps)`: 26 steps where there is room, its content where
  that is wider.
- **A recap row stays one line, beside the watched cards too.** A wrap there (tried twice) let the recap shrink to
  its names, and the cards' column, whose maximum is four cards wide, took that room first: rows on two lines beside
  three cards and an empty place (docs/notes/repair-audit-2026-12-13.md §2). Now the cards take what is left, two by
  two, and where the three columns do not fit, the kit's fit scales down. A long name in the recap gives way instead:
  its row keeps at least 11 characters' width for it, then an ellipsis, with the whole name in `title`
  (`widePanels.css`; owner rule of 2026-12-14: never fewer than 10 characters in sight).
- **A lone pattern takes its list** (`hostPatterns.css`): the final has one, and in half the narrow column "1 row"
  broke in two.
- **The abort reason's hint stands whole** (`AbortMatch.tsx`): it is "Reason for players", short enough for the
  console's column. A least width of 26 characters on the field, tried first, squeezed the column beside it
  ("Waiting for the first number" lay over the recap).
- **The "▲" has its place in every row of a list that shows movement** (`RankRow.tsx`, `results.css`): it widened only
  the row that had moved, so the longest name's row pushed the standings out of the arena until the next refit, and a
  phone's list changed its height with it.
- **Held by** `e2e/playerFit.spec.ts`: with long names, the watcher's recap ends before the watched cards at three
  widths; the hint is not cut and a lone pattern is as wide as its list.
