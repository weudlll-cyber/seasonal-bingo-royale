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
- **Standings:** `useRankMoves` compares the order of two draws; `RankRow` shows the golden "▲" ("moved up"); the row slides up 18 px with a golden glow of 1.2 s. The own row is not sticky: it has a glass background and, when it scrolls out of view, the kit's strip below the list shows it.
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
- **Points count up:** `CountUp` rolls the place line's points and the standings rows' points to the new value in 0.6 s; a screen reader gets only the final value (the moving digits are hidden from it); off under reduced motion.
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
- **Season cells on the small read-only cards** (opponents, spectators, a bot's card): the ring encloses only the number; the season icon is a small badge (its own season colour, the dark silhouette at 78 % of it) on the ring's top edge, so no line crosses it, in both states; in the right-hand column (O) it stands left of the number, so it does not stick out past the card (2026-12-06, late evening). Since 2026-12-07 (owner finding: the badge covered the second digit, "3?", "4?") the badge stands against the number's own box, just beside its last digit, and is as wide as the room the number leaves in the cell (18 px at most, 8 px at least): on a phone and at a large font it shrinks instead of reaching over a digit, and it reaches into the gap and the next cell's empty edge, never its number. The player's own card keeps its icon under the number, 2 px below the number's box. `e2e/seasonIcons.spec.ts` measures, per season cell, that the icon's box does not intersect the number's text box, on the own and the watched cards at 1280x720, 1920x950, 390x844 and the 24 px font.
- **Host console and spectator.** (Since 2026-12-07 the host console's patterns are "Patterns reached", see below.) The columns that scroll show the kit's thin scrollbar rule (`thinScrollbars.css`: thin and transparent until the pointer is over the box or it has focus). A pointer that cannot hover (a touch screen, a pen) gets the thin bar too, always in the muted text colour, on those columns and on the standings list (owner finding of 2026-12-07: the host console standings showed the thick bar with arrows); the "More below" fade stays. "Top of the round" rows and the final placement's rows are plain rows with thin dividers, no grey box per row. A player's name is never broken inside (no hyphen break, no ellipsis): it moves to the next line as a whole. The own row in the strip below the standings stays on one line: the small "out" badge and the points; the long text ("out in cut 1 · 0 pts") is its tooltip and its text for screen readers.
- **Check badge.** A marked cell's check is a white disc with a dark check and a thin dark rim, visible on the dark page as on the light one (2026-12-06, late evening: the dark disc vanished in the dark theme).
- **Final result page.** No frame (since kit v0.54.0 the kit's `<ResultFrame frameless />`, K144; before, Bingo stripped the cards in `frameless.css`), one list with thin dividers; places 1 to 3 are normal rows with a small glossy gold, silver or bronze medal (the season colours and the text colours, no new fixed colour) before the name; the line "You finished #N of M" is gone (the big place stays in the player's status); "Back to the call" is a button in the row of "Back to the lobby" and "Verify this match" (2026-12-06, late evening; order and wrapping since 2026-12-07, below).
- **The docked chat strip** is 150 px high in a desktop window under 760 px high (2026-12-06; the kit's `--sk-dock-low-height`, K142, kit v0.54.0).

## The owner's test of 2026-12-07

Decisions of that day, as facts:

- **No scrollbar in the play columns.** On the player's, the player out's, the spectator's and the host's screens, in every stage, the left column (machine, ball, "Last numbers", speed window, patterns, the log's link) and the middle column (the card or the watched cards, the host's controls) never scroll and show no scrollbar, at 1280 × 720, 1278 × 629, 1366 × 768, 1920 × 950 and 1915 × 1008 with the docked chat, light and dark. The standings may scroll inside their own box with the thin bar and the kit's fade; the viewer's own row shows whole with its points. What made it fit, in the owner's order of preference: "Last numbers" beside the drum (above; in a column too narrow for the room of 204 px, a watcher's, the row stands under the machine across the column); "Patterns reached" moved to the host's left column, in two compact columns in a window under 800 px high; then smaller: the small balls 32 px at most in a window under 700 px high, and the drum's height budget counting the log's link (it is smaller only where the window's height sizes it, 1278 × 629 and lower). The host console, whose host does not tap, shows the speed-window bar but not its line of text in a window under 700 px high. `e2e/playColumns.spec.ts` measures it through a royale's three stages.
- **The speed window opens at the landing** (owner decision of 2026-12-07, replacing the first polish where the bar ran only the rest of a window counted from the draw, about 0.8 s with the defaults): the server's window is [draw + landing, draw + landing + window], landing = `landingMs` (`packages/contracts/src/config/drawTiming.ts`, moved there from the web app so the server and the screens share it); a tap before the landing counts as one at the landing; the missed-number delay, the window's close and the next draw count from the landing too. On the screens the newest draw rides on the ball at once and reaches the cards (ring, glow, tap), "Last numbers", the standings and the screen reader at the landing (`useLanding`); the bar appears at the landing and runs the whole window. Finished matches keep their scores (the log holds each mark's points).
- **The drum keeps turning** (owner finding of 2026-12-07: on the player's and spectator's screens it stopped while the big ball was shown, and stuttered). Cause: the drum's step clamped every frame to 1/30 s, and the screens had long frames after each draw (the whole event log folded again on every render, and the card glide measuring the layout on every render), so the drum lost most of its turn. Now a long frame is stepped in pieces up to a quarter second (`drumSim.ts`), the log is folded once per update, and the glide measures only when the order or the size changes.
- **"Join the call"** in place of the kit's "Back to the call", only while a shared call is live (owner decision of 2026-12-07; kit wish in kit-adoption §22).
- **Check badges** never cover a number (`e2e/seasonIcons.spec.ts` measures each marked cell's badge against its number). **Marked balls** on the small cards are round (1:1), never ovals.
- **Watched cards** follow the standings order (#1 #2 on top, #3 #4 below) and glide to their new place in about 400 ms when two swap; no glide under reduced motion.
- **Patterns this round** (player and spectator): an open pattern shows a small muted "+50 % first" beside its points; a taken one a small grey check and "first: <name>" with no bonus hint; the viewer's own won patterns keep the filled circle with the check. Screen readers hear the whole sentence.
- **Patterns reached** (host console): one row per active pattern with its name and points; a reached one also "first: <name> · draw <n> (<ball>)" and "+N more" for the others who reached it; the open ones muted below; a newly reached row glows briefly (not under reduced motion). Long names wrap.
- **Focus rings** show only for keyboard focus and only on the focused control: a click on an empty spot of the play area no longer draws a ring around it after a key press, and a clicked standings name has no ring.
- **"Tap not accepted".** A cell already on its way to the server is not sent a second time (a held Space key or a double tap), and a refusal for a cell that is already marked reads "<ball> is already marked".
- **Spring under a drawn, unmarked number** (light theme): the Spring icon is drawn in a darker shade of its own green, at least 3:1 against its ground. At the 24 px font the small cards' season badge may shrink to the 8 px colour dot.
- **Final result page.** The chat strip is 100 px high there at every window height (a local override of the kit's `--sk-dock-height`; a per-screen height is a kit wish). The buttons keep their own width, 44 px high, in one row with a small gap, in the order Back to the lobby (primary), Join the call, Verify this match; the row wraps as a whole, never one full-width stack. Places #1 to #3 show whole without scrolling at the sizes above.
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

Three findings from the 96 review pictures (branch `fix/kit-0.57.1`):

- **The buttons after a match.** With "Join the call" a result has three buttons, and at 1280x720 "Verify this match" stood alone on a second line (the column is 446 px, the row needed 448). The buttons keep their own width with 0.6 rem a side and stand in one row while it holds them all; otherwise they all stand one under the other at their own widths, never two and one (`apps/web/src/game/useOneRow.ts`, `components/results.css`). Checked in `e2e/playColumns.spec.ts` with a live call at 1280x720, 1278x629, 1366x768, 1920x950 and 1915x1008.
- **Standings rows on one line.** The own row's bold name and its "▲" pushed "35 pts" to a second line at 1280x720. On desktop widths every ranked row is one line: the name's type gives way by what the row lacks, down to 14 px (0.875 rem: the floor grows with the reader's font size); the rank, marks and points keep their size; where that is not enough, the row of a player who is out leaves out its season marks and the "out in cut K · " of its note, as on a phone and in the pinned strip (owner decision of 2026-12-06): the seasons no longer count, "Out of the match" above the row says it is out, the lead stays for screen readers and the points always show (the final's "#9 bot-06 out in cut 2 · 80 pts" and the own "#16 … out in cut 1 · 30 pts" at 1280x720); only below that floor does the row wrap as before (fit F7). Names are never cut, never ellipsised and never broken inside (`apps/web/src/components/useRowFit.ts`). Phones keep the wrap. Checked in `e2e/playColumns.spec.ts` (the points level with the rank in every standings row and the pinned own row, player, spectator and host, every stage, both themes).
- **Round watched cells.** At 1278x629 the watched cards' cells are wider than high, so their grey discs, season rings and marked balls were flat ovals and the balls were lower than their numbers. A watched cell is now round in its wider column, as wide as high, and never smaller than its number's text box (two digits: 1.45 of the type size wide). In a short row the number gives way first, down to the card numbers' 16 px (1 rem, owner decision of 2026-11-20; `e2e/playerFit.spec.ts` at 24 px), and then the round cell reaches into the 2 px gaps above and below (negative margins), so the cards keep their height. It never reaches the next row's digits: in the lowest rows (1024x600 under the chat strip, where the re-check sweep found "text covered") the number is at its floor and the ball gives way after it, as the owner's rule says. The season badge takes its room from the column (`apps/web/src/game/wideCards.css`). Checked in `e2e/seasonIcons.spec.ts` at the review's six sizes and a 24 px root font, and under the docked chat strip in `e2e/playColumns.spec.ts` (`e2e/roundCells.ts`: ball box ≥ number box, cell 1:1 within 5 %).

## Left for the owner

Listed in docs/MORNING.md.
