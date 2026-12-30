# 01 — Game Design Document

> Part of the Seasonal Bingo Royale specification. Index: [README](README.md).
> Every rule in this document that carries a number is a **configurable default**, not a constant. The authoritative list of configuration keys is in [11-admin-panel.md](11-admin-panel.md) §4.

## 1. Vision

Seasonal Bingo Royale is classic 75-ball Bingo turned into a multi-round elimination tournament. The four Seasonal Tokens seasons — Spring, Summer, Autumn, Winter — are built into the card itself: each card carries four season cells, and marking them triggers configurable bonuses. Collecting all four in one match triggers **Season Complete**.

The same match engine runs a fast **realtime** match (draws every few seconds, players watching live) and a slow **asynchronous** match (draws every few minutes or hours, players dropping in whenever they like).

### 1.1 Fixed product facts

| Fact | Source |
|---|---|
| No prizes of monetary value. No payout, no wagers, no token transfers. Players compete for placements and a leaderboard. | Owner decision, 2026-10-19 |
| The game is a standalone product and must also be easy to embed into the Seasonal Entertainment website. | Owner decision, 2026-10-19 |
| Launch sizing: up to ~200 concurrent players. | Owner decision, 2026-10-19 |
| All source code, specs and repository docs in English. Player-facing UI in English. | Owner standing rule |

Because nothing of value can be won or bought, the game is a skill-free game of chance **without stake**, which keeps it outside gambling regulation. Any future change that adds a stake or a prize of value is a separate project that starts with a legal review — the data model deliberately has **no currency, balance or wallet fields** (see [04-database-design.md](04-database-design.md)).

## 2. Glossary

| Term | Meaning |
|---|---|
| **Match** | One complete tournament: from lobby to final ranking. |
| **Stage** | A section of a match with its own rules: `qualification`, `elimination`, `final`. |
| **Round** | One Bingo game inside a stage: fresh cards, a draw sequence, ends on a round-end condition. |
| **Draw** | One ball taken from the pool: a number 1–75. |
| **Card** | A 5×5 grid owned by one player for one round. |
| **Season cell** | One of four card cells tagged with a season. Marking it activates that season. |
| **Mark / daub** | A cell becomes marked when its number has been drawn (auto) or the player taps it (manual). |
| **Pattern** | A set of cells that, when all marked, counts as a Bingo (line, corners, X, full house, custom). |
| **Cut** | The elimination step at the end of a round or stage. |
| **Ruleset** | A versioned, named bundle of all gameplay configuration. A match is frozen to one ruleset version when it opens. |

## 3. Core loop

```
Lobby ─► Stage 1 (qualification) ─► Cut ─► Stage 2 (elimination) ─► Cut ─► … ─► Final ─► Ranking
            │ round 1 ─ round 2 …               │ round …                           │ round …
```

1. **Join.** Player enters a lobby for a scheduled or open match.
2. **Round starts.** Every active player receives a fresh card (or `cardsPerPlayer` cards).
3. **Draws.** The server draws numbers at the configured cadence.
4. **Marking.** Drawn numbers are marked (auto or manual — §6).
5. **Scoring.** Marks, patterns, season effects and speed add points (§8).
6. **Round end.** When the round-end condition is met (§7.3) the round closes.
7. **Cut.** At configured points, the lowest-ranked players are eliminated (§7.4).
8. **Final.** Finalists play the final stage; the winner and all placements are fixed.
9. **Leaderboard.** Match placements feed the season leaderboard (§10).

Eliminated players stay in the match as **spectators**: they keep watching and chatting, they do not play.

## 3a. Game types and prizes

A match is one of three **game types**, chosen by whoever starts the match (admin
or organiser). Sections §4–§9 of this document apply to the `royale` type unless
stated otherwise; the two classic types replace stages, cuts and the jackpot with
a single classic round.

| Game type | Draw pool | Card cells | Structure |
|---|---|---|---|
| `royale` | 75 numbers | 24 numbers + 4 season cells (one per season) + free centre | Multi-stage elimination with cuts, Season Complete and the seasonal jackpot — the specification as given in §4–§9. |
| `classicSeasons` | 75 numbers plus 4 season symbols (one per season) | 20 numbers + 4 season cells carrying the season symbol instead of a number + free centre | One classic 75-ball round, with season symbols drawn like numbers. Drawing a symbol marks that symbol's cell on every card. No stages, no cuts, no effects, no Season Complete bonus, no jackpot. |
| `classic` | 75 numbers | 24 numbers + free centre; no season cells | One plain classic 75-ball round, numbers only. |

The four season cells in `classicSeasons` still obey the §4 placement rule: four
different rows, four different columns, never the centre. Each cell shows the
season icon in place of a number. The symbol pool is drawn together with the
numbers from a single shared sequence, so a draw ends up as either a number or
a symbol, never both.

The classic types run in either `realtime` or `asynchronous` mode. Marking mode
and draw interval come from the ruleset (§5, §6).

### 3a.1 Classic prize catalogue

Both classic types play for a set of prizes ticked by the starter before start:

| Prize key | Awarded to | Points |
|---|---|---|
| `rows-1` | First player whose single card has 1 complete row. | 100 |
| `rows-2` | First player whose single card has 2 complete rows. | 200 |
| `rows-3` | First player whose single card has 3 complete rows. | 300 |
| `rows-4` | First player whose single card has 4 complete rows. | 400 |
| `rows-5` | First player whose single card has 5 complete rows (i.e. all rows). | 500 |
| `columns-1` … `columns-5` | Same for columns. | 100 × N |
| `oneDiagonal` | First player with either diagonal complete. | 150 |
| `bothDiagonals` | First player with both diagonals complete. | 300 |
| `fourCorners` | First player with the four corner cells marked. | 100 |
| `fullCard` | First player to mark every cell. | 500 |
| Custom library patterns | As defined per pattern. | per pattern |

Ticked by default (changeable before start, stored in the ruleset defaults, also
editable in admin): `rows-1`, `rows-2`, `fourCorners`, `oneDiagonal`, `fullCard`.

Rules:
- A prize is decided when the speed window of the draw that first completes it
  closes (§6), and goes to **everyone** who has it complete by then: players
  completing it on the same draw, and players who tap the missing number inside
  that window. After the window has closed the prize is no longer open.
- Draws continue until every ticked prize is decided; then the round ends when the
  speed window of that draw closes.
- Catalogue order (lowest to highest value), used for the placement tie-break
  below: `rows-1`, `columns-1`, `rows-2`, `columns-2`, `rows-3`, `columns-3`,
  `rows-4`, `columns-4`, `rows-5`, `columns-5`, `fourCorners`, `oneDiagonal`,
  `bothDiagonals`, custom patterns in library order, `fullCard` highest.

### 3a.2 Placement in classic types

Final placement in a classic round is computed from the awards:

1. Most valuable prize won (catalogue order; `fullCard` highest).
2. Number of prizes won.
3. Number of marks on the player's card at the end of the round.
4. Join timestamp (earlier first) — deterministic last resort.

Royale placement is unchanged (§7.5, §8.4).

### 3a.3 Leaderboard switch

A `countsForLeaderboard` flag is set per match. Default: on for `royale`, off for
the classic types. The season leaderboard (§10) counts only matches with the
flag on.

## 4. The card

- 5×5 grid, columns B-I-N-G-O, numbers from the classic ranges: B 1–15, I 16–30, N 31–45, G 46–60, O 61–75.
- **Column order (decided 2026-10-20):** in every column the numbers are in ascending order from top to bottom. Season cells (royale) and season symbol cells (`classicSeasons`) keep their positions; the numbers of that column fill the remaining cells in ascending order.
- The card shows the letters **B I N G O** above its columns.
- Center cell (N3) is a **free cell**, marked from the start (`card.freeCenter`, default `true`).
- **Four season cells** per card, one per season, placed at random non-center positions. A season cell still has its normal number; its season icon is shown on top.
- Constraint: the four season cells occupy four **different rows and four different columns**. This keeps Season Complete from ever being a single line by construction.
- Cards are generated by the server from the round seed (§9). The client never generates cards.
- `cardsPerPlayer`: default 1, max 4. Scoring is per player: the sum over all cards.

## 5. Draws

- The pool holds the 75 numbers. Draws are without replacement.
- A round ends at the latest when the pool is exhausted.
- A round never ends at the moment of a draw. When a round-end condition is met on a
  draw, the round ends once the speed window of that draw has closed, so its number
  can still be tapped (with bonus inside the window). The same holds for the last
  draw of the pool.
- Draw cadence is a ruleset value per mode:

| Mode | Default draw interval | Allowed range |
|---|---|---|
| Realtime | 5.5 s (D12, 2026-12-08) | 2 s – 60 s |
| Asynchronous | 15 min | 1 min – 24 h |

- Asynchronous matches may define **quiet hours** (no draws, e.g. 00:00–07:00 in the match’s time zone).
  **As built (WP-14, first draft):** the quiet hours are whole hours, the start included and the end not; a start after the end wraps past midnight (22:00–06:00). The match's time zone is the host's browser time zone at creation (an IANA name, UTC when unknown). A timed draw that would fall inside the quiet hours comes at their end (on a spring night that skips the end hour, at the first moment after the gap); the host's Draw next is refused inside them (**D30, 2026-11-01:** quiet hours apply to the host too); timed draws after that keep the interval from the end. Only the battle royale can be asynchronous (only it has an asynchronous default ruleset; **D32, 2026-11-01**). The draw interval of an asynchronous match is set in minutes on the form (1–1440) and in the host console, and shown as minutes or hours. Its screens show no speed window or speed bar (marking is automatic) and say “In progress” where a realtime match says “LIVE”. The pause between royale rounds stays the realtime default (15 s, D21; **D35, 2026-11-02:** unchanged for asynchronous matches).
- **Draw control (decided 2026-10-20):** whoever starts a match chooses the draw mode:
  - `auto` — the next item is drawn after an interval the starter sets in seconds, within the allowed range of the table above;
  - `host` — the next item is drawn only when the host presses **Draw next**.

  The host can switch between the two modes at any time during the match, and change the `auto` interval. This applies to all three game types, realtime and asynchronous. The speed window (§6) always starts when a draw becomes visible: when its ball has landed (§13; **owner decision of 2026-12-07**). The draw order never depends on timing or mode: it is fixed by the match seed (§9).
- **Shortest interval (D12, decision of 2026-12-08):** the interval the host sets is the real pace. A timed draw comes exactly one interval after the previous one was due (a draw that ran a little late does not push the ones after it). So the interval of a realtime match is at least the ball's landing, then the match's longest tap time, then 0.3 s:
  - the landing is the draw animation (§13: at most 2.2 s, at most half the interval);
  - the longest tap time is max(speed window, the missed-number delay when “mark after N s” is chosen);
  - the interval is never below the 2 s of the table.

  With the 3 s window that is 5.5 s, which is now the default interval of every realtime ruleset. The create form and the host's live seconds field refuse a shorter value with a plain message; the server keeps the interval in range as well. A preset stored before this change keeps its speeds, and a match created from it gets the shortest interval instead (until 2026-12-08 the rule was the longest tap time + 1 s, 4 s with the 3 s window, and the real pace was the later of the interval and landing + window).
- **Host draws keep the timed pace (D13):** with `host` draws, Draw next stays locked until the moment the next number would have been drawn under timed draws — the match's interval since the round's last draw (so never shorter than D12). The button shows the remaining seconds. The server refuses a draw that comes too early. The round's first draw is not locked.
- Every drawn number is shown with its column letter (e.g. “G 52”); a drawn season symbol is shown as its icon.

## 6. Marking modes

| Mode | Behaviour | Default for |
|---|---|---|
| `auto` | The server marks every drawn number on every card instantly. | Asynchronous |
| `manual` | The player taps the cell. A tap within `speedWindowMs` (default 3000 ms) after the draw becomes visible earns a **speed bonus**. What happens to a drawn number the player has not tapped is the match's **missed-number rule** below. | Realtime |

**When the window opens (owner decision of 2026-12-07).** A draw becomes visible when its ball has landed: `landing` = the draw animation's length of §13, min(2.2 s, half the shortest gap between draws of the match's speed) — a live match with timed draws: half its interval; host draws: 2.2 s; an asynchronous match: half its catch-up pace. The speed window of a draw is [draw + landing, draw + landing + `speedWindowMs`]. A tap that arrives before the landing counts as a tap at the landing (the full bonus). The missed-number delay, the window's close (and so the round end and prizes, D10) and the earliest next draw count from the landing too; with timed draws the next draw comes at the later of the interval and the window's close. The landing is derived from the match's settings at the moment (one function shared by the server and the screens, `landingMs` in `@sbr/contracts`), never stored. Finished matches keep their scores: every mark's points are in the event log (`cellMarked.markPoints`), and replay and verification read them, they do not recompute speed bonuses. The Test a match, which has no animation, keeps a landing of 0.

**Missed-number rule.** Whoever starts a match chooses one rule for all players of that match:

- `autoMarkAfter` with a delay in seconds (default 3, at least the speed window): a drawn number the player has not tapped is marked for them, without bonus, when the delay has passed.
- `noAutoMark`: a missed number stays open; the player may still tap it until the round ends, without bonus. When the round ends, open numbers stay unmarked.

In both rules the speed bonus is earned only by a tap inside the speed window. Patterns, season activations and Season Complete count only from marked cells: under `noAutoMark` an untapped number does not count until it is tapped. A tap on an undrawn number is always rejected by the server, so there is nothing to gain by cheating a mark.

The rule applies to human players. Bots (development only: the Test a match's simulation and the bots a dev host adds to a live test match, 15 WP-08) always mark on the draw.

## 7. Battle royale structure

### 7.1 Match template

A match follows a **match template** from the ruleset — an ordered list of stages:

```yaml
# example default template "royale-100"
stages:
  - kind: qualification
    rounds: 2
    cutAfterStage: { keep: percent, value: 50 }
  - kind: elimination
    rounds: 2
    cutAfterEachRound: { keep: percent, value: 50 }
  - kind: final
    rounds: 1
    winCondition: firstFullHouse
```

With 100 starters: 100 → 50 after qualification → 25 → 13 (rounded up) → final.

**As built (fixed 2026-11-04, audit-3 G2):** each stage of the ruleset carries its cut rule (`cut`) and when it runs (`cutTiming`): `afterStage` cuts once after the stage's last round, `afterEachRound` after each of its rounds. The royale defaults (realtime and asynchronous) set `afterStage` for the qualification and `afterEachRound` for the elimination, as the template above; the engine cut after every round before, so 100 starters reached the final as 7. A round without a cut ends with its recap and pause as usual, without the cut screen or the cut card. A ruleset frozen into a match before the field existed has no `cutTiming`; such a stage cuts after each round, so recorded matches replay exactly as they were played.

**Pause between rounds (D14):** whoever creates a royale match chooses what happens after a round and its cut: “wait N seconds” (default 15, at least 3; D21), after which the next round starts on its own, or “the host starts the next round”. With the host option the host console shows **Start next round** during the pause, players read “Waiting for the host to start round N”, and the server starts the next round only on the host's command.

**Interlude between royale rounds (D20):** the pause after a royale round and its cut shows an interlude: a recap of the round just played. The server builds it from the match's own events and sends it to every viewer (players, eliminated players, spectators, the host): the round's top three by points scored in that round; the biggest climber (most places gained in the standings during the round, the standings ordered as in §8.4, ties by points in the round); the players out in this cut (how many, up to 8 names) and those the Winter shield saved; who completed all four seasons in the round; the fastest tapper (lowest average time from a draw's landing to the player's own tap, a tap before the landing counting as 0 (2026-12-07), over at least 5 taps inside the speed window; left out if nobody qualifies); and the round's facts (numbers drawn, players still in). An item with no content is left out. The recap is for fun only: it awards no points, no shields and no effects and changes no ranking. It holds nothing secret (no seed, no undrawn number, no other player's card). On screen it is a sequence of 3–5 cards below the cut screen (top three on the podium, climber, cut and shield saves, Season Complete and fastest tapper, facts) that advance by themselves and can be stepped with Previous and Next. With a timed pause the cards share the time left evenly and the screen ends with “Next round in N s”; each card gets at least the time it needs to be read at a calm pace (5 s), so a short pause shows fewer cards, the most important first (top three, cut, seasons and speed, climber, facts). With “the host starts the next round” the cards go round until the host presses **Start next round**, which stays in view above them on the host console. Motion stops under prefers-reduced-motion. The Test a match shows the same recap at the same point, from the same server builder (without the fastest tapper: the simulation keeps no tap times); its pause is the next draw's interval, or until Draw next with host draws.

**Ending a timed pause early (D21, 2026-10-29):** the default pause between royale rounds is 15 seconds (it was 6; the minimum stays 3), long enough for the recap's three most important cards (top three, cut, seasons and speed). During a timed pause the host console shows **Start next round now**; one click starts the next round for everyone at once, and the event log records that the pause ended then. Only the match's host may do this, and only during the pause. During any pause between rounds the host console shows neither Draw next nor its line about when it opens, and the players' screens show “Round over” in place of the last number until the next round's first draw; on every screen the row of drawn numbers then highlights none as the newest (an orange last number reads as “tap now”). A player's Previous and Next only flip the recap cards on their own screen. “The host starts the next round” (D14) is unchanged.

### 7.2 Scoring carry-over

Per stage, `scoreCarry` decides what happens to points when a stage starts: `keep` (cumulative), `reset`, or `scaled` with a factor (default `keep` for qualification→elimination, `reset` for the final). A stage can multiply all points earned in it (`stageMultiplier`, e.g. final ×2) — this is the **progressive scoring**. The royale default rulesets use multiplier 1 in every stage; the multiplier stays configurable per ruleset.

**The final's fresh start (D23, decided 2026-11-01):** the final keeps its `reset` (every finalist starts the final at 0 points), and the screens say so: when the final stage begins every viewer sees “Final: all N finalists start at 0 points —” followed by how the final is won (§7.5, §13). In the standings the finalists and the players out of the match are separate groups.

**Stage multiplier (D11, decided 2026-10-21):** every stage of the royale defaults has `stageMultiplier` 1, so a point is worth the same in every stage; a ruleset may still set another factor per stage (0.1–10).

### 7.3 Round-end conditions (one per round)

| Condition | Round ends when … |
|---|---|
| `drawCount` | N numbers have been drawn (default 40). |
| `firstBingo` | Any player completes any active pattern; draws continue for a short `graceDraws` (default 0) so ties on the same draw count. |
| `bingoQuota` | K players have completed a pattern (e.g. 10 % of active players). |
| `firstFullHouse` | Any player marks the whole card. |
| `poolExhausted` | Always applies as the upper bound. |

### 7.4 Cuts (elimination)

- `keep: percent | count | scoreThreshold`.
- A percentage keeps the number of survivors rounded up (D18): 50 % of 25 keeps 13, 33 % of 10 keeps 4.
- Ranking for the cut uses the tie-break chain in §8.4.
- Minimum survivors: `max(cut result, minSurvivors)` (default 2).
- If the active field is already at or below the final size, remaining elimination stages are skipped.
- **Winter shield** (§8.2) can save a player from a cut. **D26 (2026-11-01):** every player within the margin below the line who holds a charge is saved, even if that means nobody goes out in that cut; there is no limit. The cut line then reads “Cut 2: 6 go on, 0 are out (3 saved by Winter shield)”.

### 7.5 Final

- Final win conditions: `firstFullHouse` (default), `highestScore` after N draws, or `firstPattern`.
- The final always produces a complete placement list: winner = 1st, others by score/tie-break. Eliminated players are placed by elimination order, then by score at elimination. The winner is named by the final's win condition: `firstFullHouse` the player whose full card ended the final, `firstPattern` (`firstBingo` in the ruleset) the player who completed an active pattern, `highestScore` (`drawCount`) the highest score. Several winners on the same draw (two full cards on one draw, or patterns within the grace draws) are ordered among themselves by §8.4, above every other finalist (fixed 2026-11-01: the placement had ordered all finalists by points only).
- **D23 (2026-11-01):** during and after the final the standings show the group “In the final” (final points, from 0) above the group “Out of the match”, each row of the latter with the cut the player went out in and the points at that moment (“out in cut 2 · 515 pts”). The order of the groups and the placement rule above are unchanged.

### 7.6 Match size and lobby

| Setting | Default |
|---|---|
| `minPlayers` to start | 2 (the ruleset's `lobby.minPlayers`; Start and the automatic start both read it, decided 2026-10-23) |
| `maxPlayers` per match | 200 |
| Lobby open before start | 10 min (realtime) / 24 h (async). **D31 (2026-11-01):** when an asynchronous match's 24 h are over and it has not started, it starts by itself with at least `minPlayers` joined (the normal 10-second countdown); with fewer the system cancels it with the reason “Too few players joined within 24 hours” (D17 cancelled-match page). Maintenance holds this start like every other automatic start (D22). **D33 (2026-11-02):** an asynchronous match with an announced start time keeps its lobby open until that time instead (then the same rule; the system's reason is “Too few players joined by the start time”). **D34 (2026-11-02):** the waiting room and the host console of an asynchronous lobby say “Starts or closes at 22:25 (in 3 h)” (another day: “on Tuesday 3 November at 22:25”), in the viewer's local time, counting down live; the lobby card uses the same line. As built: the match row stores the closing time (`lobby_closes_at`, set at creation) and the `lobby_close` step goes through the persistent scheduler (survives a restart) at that time; the realtime 10 minutes are not enforced. |
| Late join | None: nobody joins a running match (D53, 2026-11-06). |
| Start rule | chosen at creation: the host starts it (default), at a set time (at least a minute and at most a week ahead), or when every place is taken; a 10-second countdown either way. A set time is an announcement (D16): the host can always start the match with “Start match”, before or after that time. “Start automatically at the start time” (default off) is set at creation and can be switched on and off in the console until the match starts. With it on, the match starts itself at the start time if at least `minPlayers` players have joined (the 10-second countdown begins at that time); with fewer it neither starts nor stops: it waits, and the console says “Not enough players at the start time — start it yourself or abort”. (`either` is not offered yet.) |
| Registration status | the same line for the host (console) and players (waiting room, lobby card): no start time → “Registration open until the host starts the match”; a set time → “Starts at 22:25 (in 12 min)” (with the day when it is not today), counting down live, followed by “starts automatically” or “the host starts it” (D16); start when full → “N places left”. “Starting…” appears only during the real 10-second countdown. |
| Waiting room, seasons overview | **Owner decision of 2026-11-25:** in the waiting room of a **royale** match, below the match's facts (title, game type, rules line, prizes), a disclosure “What the seasons do” lists the four seasons, one line each with the season's icon and name and what it does once collected, from the match's frozen ruleset (the same numbers the match will use; the sentences of the status panel, §8.2: “Summer boost: your marks and speed bonus count ×1.5 — 8 more numbers”, the Autumn harvest, the Spring growth, the Winter shield), and a line that all four give the Season Complete bonus (§8.3). Not shown in Season-Bingo and Number-Bingo (there the seasons have no effect). Standalone and website mode alike. It never pushes Join out of view: open on a desktop (from 960 px) in a column beside the players and Join, closed on a phone. |

## 8. Scoring and seasons

**Maintenance holds every start (D22, 2026-10-31):** While maintenance is on (`sbr maintenance on`), nothing starts by itself: neither the automatic start at a set start time nor “start when full”. Such a match waits in its lobby; when maintenance is turned off, a due automatic start runs (or “start when full” is checked again). The host's “Start match” is refused while maintenance is on, with the same error as creating a match (503 `MAINTENANCE`) and the operator's reason shown; the console shows the button disabled with that reason beside it, so the host knows before pressing. While a due start is held the registration line reads “Held by maintenance — starts when maintenance ends” (not “Not enough players”). Running matches finish as before.

### 8.1 Base points (defaults)

| Event | Points |
|---|---|
| Mark | 10 |
| Speed bonus (manual mode, inside window) | up to 10, linear decay over the window |
| Line (row / column / diagonal) | 100 |
| Four corners | 100 |
| X pattern | 250 |
| Full house | 500 |
| Custom pattern | set per pattern |
| First player to complete a pattern in the round | +50 % of the pattern value |
| Season Complete | 300 + event (§8.3) |

A pattern scores once per card per round.

**First player to a pattern (D45, 2026-11-04):** when several players complete the same pattern on the same draw, the bonus goes to the one whose completing tap the server received first. When the server cannot tell them apart, every one of them gets it: automatic marking, the missed-number auto-mark, or the same receive time. Join order no longer decides. A completion on a later draw never gets it. As built: the tap's receive time travels with the mark and is stored on the `patternScored` event (`tapAt`). “Patterns this round” names everyone who got the bonus.

### 8.2 Season effects

A season activates the moment its season cell is marked. Each season is bound to one **effect type** from a fixed catalog; a season's type is set in the ruleset's defaults (`packages/contracts/src/config/defaults/`); the admin's editor offers only its parameters, never the type. New effect *types* require code; everything else is configuration.

| Effect type | Parameters | Meaning |
|---|---|---|
| `addPoints` | `points` | Instant points. |
| `multiplier` | `factor`, `durationDraws` | The points for marking (with growth) and the speed bonus earned in the next N draws × factor (D44). |
| `growth` | `pointsPerMark`, `durationDraws` | Each further mark in the next N draws earns an extra, increasing amount (+1×, +2×, +3× …). |
| `harvest` | `scope` (row/column/card), `pointsPerMarked` | Instantly scores every already-marked cell in the scope. |
| `shield` | `rankMargin`, `charges` | At the next cut, if the player would be eliminated but is within `rankMargin` places of the cut line, the player survives instead. Consumes one charge. |

Defaults (matching the theme in the brief):

| Season | Default effect | Default parameters |
|---|---|---|
| Spring — growth | `growth` | 2 points per mark, 10 draws |
| Summer — score boost | `multiplier` | ×1.5, 8 draws |
| Autumn — harvest | `harvest` | row of the season cell, 15 points per marked cell |
| Winter — control / defense | `shield` | margin 3 places, 1 charge |

Rules:
- Effects of the same type do not stack; a second activation refreshes the duration. A second Winter shield refills the shield to the effect's charges; it never adds to them (a shield holds at most `charges`).
- Different effect types stack; multipliers apply after growth.
- **What the Summer boost multiplies (D44, 2026-11-04):** the multiplier effect multiplies a mark's points and its speed bonus during its draws: (mark + growth + speed bonus) × factor. Pattern points and instant points (Autumn harvest, Season Complete) are not multiplied. The player's sentence says so: “Summer boost: your marks and speed bonus count ×1.5 — 5 more numbers”.
- Shield charges persist across rounds within the match; they expire at the end of the match.
- At a cut every player within the margin below the line who holds a charge is saved, however many that are (D26, §7.4).

### 8.3 Season Complete

- Triggers when a player has activated all four seasons **within the same match** (cells may be marked across different rounds).
- Grants `seasonComplete.points` (default 300) and one **Season Complete event**: a broadcast announcement to the match, a badge on the player’s profile, and a counter on the leaderboard.
- Optional `seasonComplete.effect` (any effect type from §8.2) — default none.
- Counts once per player per match.

### 8.4 Ranking and tie-breaks

Within a round, stage or match, players are ordered by:
1. Points (higher first)
2. Number of completed patterns
3. Seasons activated
4. Draw index of the player’s last scoring event (earlier first), counted over the whole match (fixed 2026-11-04, audit-3 G5: a round's own index made draw 5 of a later round come before draw 30 of an earlier one)
5. Join timestamp (earlier first) — deterministic last resort

The cut, the final placement and the standings in the round recap (D20) all use this one chain; the live standings order players with equal points as the server ranks them: those still in by the server's order sent with every live view (`rankedIn`), those out in one cut in the order of that cut, so a live rank, the away summary's rank and the final place agree.

### 8.5 Seasonal jackpot

A **points** jackpot (never money):
- Starts at `jackpot.base` (default 1000) per match and grows by `jackpot.growthPerRound` (default 250) each round in which nobody claims it.
- Claimed by the first player who completes **Season Complete together with a full house in the same round**.
- Unclaimed jackpot at match end is dropped (no rollover between matches; owner decision of 2026-12-25: the setting was never built and is removed).

## 9. Fairness and verifiability

- Each match has a server-generated 256-bit secret seed. At match open the server publishes `sha256(seed)` (the **commitment**).
- Cards, season-cell positions and draw order for every round are derived deterministically from the seed (HMAC-SHA256 counter DRBG with domain separation per round and purpose).
- After the match ends the seed is published. Anyone can recompute all cards and draws and verify the commitment. The match page offers a **“Verify this match”** download (seed + ruleset version + participant card IDs).
- As built (NIGHT-6): `GET /api/v1/matches/:code/verify` reveals the seed once the match has finished or was cancelled (409 before), and the server recomputes every round's draw order, every draw and every card from it with the domain's `verifyMatch`; the page "Verify this match" (`#/verify/<code>`, linked from the final screen and the cancelled page) shows the commitment, the seed, the result per round and offers the data as JSON. The seed never travels in a socket frame or state answer.
- Admins cannot see the seed of a running match (it is stored encrypted with a key the admin UI never decrypts; see [03-security-architecture.md](03-security-architecture.md) §9).
- Changing configuration never affects a running match: the match is frozen to its ruleset version.

## 10. Leaderboards and profiles

| Board | Period | Ranks by |
|---|---|---|
| Season board | One calendar quarter in UTC, named after the season: Winter Jan–Mar, Spring Apr–Jun, Summer Jul–Sep, Autumn Oct–Dec (D27) | League points |
| All-time board | Forever | League points |
| Match board | One match | Placement |

**League points** per match: `placementPoints[place]` from a configurable table (default: 1st 100, 2nd 70, 3rd 50, 4–10 25, 11–25 10, finalists +10, everyone who finishes the match 2). Rank on the season board = sum of league points; tie-break: wins, then Season Completes. **D28 (2026-11-01):** players equal on league points, wins and Season Completes share a rank on the season and all-time boards and in the “your own row ±5” view (standard competition ranking: 1, 2, 2, 4); within the tie they are listed by display name.

Only matches with the `countsForLeaderboard` flag on contribute to league
points (§3a.3). The flag defaults to on for `royale` and off for the classic
types, and can be flipped per match before start. A test round (a match started
while the website shows the game as "Coming soon", or one a host or an admin marked with the
"Test round" switch when starting it, in any state of the game; the choice is made at the start
and never changes, K139) counts nowhere whatever
the flag says: no league points, no badge, no profile figure, not on any board
and never in the open rounds the website lists (it has no "Show on the website" choice).

On the boards every name stays on one line (on a phone too, never broken at a hyphen); a name too long for its column is shortened with an ellipsis, and the full name is on the profile it links to (SLOW-FINISH, 2026-11-02).

Leaderboard integrity rules are in [03-security-architecture.md](03-security-architecture.md) §11.

Profile shows: display name, avatar (from the list of built-in avatars or the identity provider), matches played, wins, best placement, Season Completes, badges. No real names, no e-mail address shown publicly. **D29 (2026-11-01):** the Season Complete badge and the profile figures (matches played, wins, best placement, Season Completes) count only finished matches without bots; a match with bots stays listed under the profile's recent matches with its reason (“No league points: bots played”).

- As built (WP-15 first draft): league points per the default table (`LEADERBOARD_DEFAULTS` in `packages/contracts`; finalists are royale players never eliminated; the finish bonus goes to everyone with a final place) only from finished matches with the switch on, no bots and at least 8 distinct humans (with a confirmed e-mail address in website mode, or in a standalone install only with `SBR_FEATURE_EMAIL_VERIFICATION` on, D59); written once per match in the finish projection. Season boards are calendar quarters in UTC named Winter (Jan–Mar), Spring, Summer, Autumn and the year (D27). Shared ranks (D28) are computed over the whole period on every read. The Season Complete badge is given only in finished matches without bots, and the profile (`#/players/<name>`) counts only those (D29, one line under the figures says so); its recent matches list matches with bots too and say per match whether it gave league points and if not why; no avatars yet. Player names in the live standings and the final placement link to the profile (never bots).

## 11. Realtime vs. asynchronous — what differs

Everything is the same engine. Only these ruleset values differ by default:

| Aspect | Realtime | Asynchronous |
|---|---|---|
| Draw interval | 5.5 s (D12) | 15 min |
| Draw control (§5) | `auto` or `host`, switchable during the match | `auto` or `host`, switchable during the match |
| Marking | manual + speed bonus | auto |
| Lobby window | 10 min | 24 h |
| Notifications | in-app only | in-app only: a marker in My matches (D54, 2026-11-06) |
| Return experience | live view | “While you were away” summary: draws, marks, season activations, rank changes, cuts survived |

**Several matches at once (D39, 2026-11-02):** a player may be in several matches at the same time (for example an asynchronous one and a realtime one), each in its own tab; the matches stay independent (state, standings, seasons, shield, the screens' live updates). The lobby shows a signed-in player “My matches” above the list: their matches that are not over (in the lobby, counting down or running; asynchronous and realtime), each with its title, its pace (“Realtime” / “Asynchronous”), where it stands (“Waiting for the host”, “Waiting for players” under start when full, “Starts at 22:25”, “Starts or closes at …” for an asynchronous lobby, “Starting…”, “Round 2”, “Round 2 · you're through” once the player came through a cut, “Out in cut 1 · watching”) and **Open**, which opens it in the same tab; an asynchronous match with events since the player last opened it carries a dot and “new” (the only notification, D54; opening the match clears it, and draws the player watched live never bring it back; the server decides it); without such matches the section is hidden. The lobby list and “My matches” come in one answer and refresh together, so they always show the same state; a lobby whose 10-second start countdown runs says “Starting…” on its card too (not “Open to join”); a lobby whose places are all taken and that is not counting down says “Full” (on its card, in the waiting room, in the console, and in “My matches” before where it stands, e.g. “Full · Waiting for the host”) and offers no Join; Watch stays. Hosts keep “Your matches” on the create page.

## 12. Chat in the game

- One chat room per match (all participants and spectators), plus a global lobby room.
- Eliminated players keep chat access.
- Full requirements: [06-realtime-architecture.md](06-realtime-architecture.md) §7 and [03-security-architecture.md](03-security-architecture.md) §12.

## 12a. Live call

A match may be linked to a Seasonal Entertainment website call. The link shows
an embedded call view of the website next to the match; the website's rules for
the call are unchanged. The game stores only the call reference
(`matches.host_call_ref`, 04 §3.3), never audio or video. A linked call is
offered only in combination with a match; it is not a standalone product of this
game. The embeddable call view itself is a separate website task (see
BACKLOG; website: embeddable call view).

## 13. Visual and audio design

- Brand: the four Seasonal Tokens seasons and their original icons; the season colours shared with the Seasonal Entertainment website (Spring `#afb84e`, Summer `#e06e22`, Autumn `#f9a825`, Winter `#04aaf7`); font Luxora Grotesk. Assets and their origin: [assets/README.md](../../assets/README.md).
- The Seasonal Entertainment website's look (its SE style, same token names and values): light and dark, both meeting WCAG AA. Light is a warm off-white page, dark a night-blue one, each under four soft glows of the token colours; cards are translucent so the glow shows; buttons are pills (primary solid, secondary glass); headings in Luxora Grotesk Bold (700). The top bar shows the website's round emblem beside the “Seasonal Bingo Royale” wordmark, and a light/dark toggle. Theme logic as on the website: a stored choice (`se.theme`) wins, otherwise the system setting, followed live; the theme is set before the first paint by an external script (the CSP forbids inline scripts) and `color-scheme` follows it.
- Signed out, the top bar offers “Sign in” and “Register”: register with a display name (3–24 letters or digits), an e-mail and a password of at least 12 characters; every refusal reads as a sentence (wrong e-mail or password — the same answer for an unknown e-mail —, name or e-mail in use, weak or common password, too many tries).
- After Create match, and in the console while the match is in the lobby: “Your match is open — players can join now from the lobby (code XXXXXX).”
- Cards show the letters B I N G O above the columns, with each column's numbers ascending (§4). The draw ticker, banners and announcements show every number with its letter (“G 52”) and every season symbol as its icon (§5).
- Key moments get a distinct animation and sound: draw, mark, pattern, season activation (per-season colour burst), Season Complete (four-colour sequence), cut (“You're through — next round in N s” / “You're out in cut N — you can keep watching”), final win.
- Every event line (banners, the match log) is plain English, never an internal reason, event or prize key: “Round 1 over — all 40 numbers drawn”, “Round 5 over — bot-14 filled the whole card”, “bot-16 collected all four seasons”, “Cut 1: 12 go on, 8 are out (2 saved by Winter shield)”, “Full card won by bot-02 on draw 37 (G 52)”. Server error codes reach the screen as sentences too.
- One match log per screen, newest first, hidden while empty.
- Standings and the final placement are ranked rows: rank, name, the four season icons with the collected ones lit (royale), points; the viewer's own row highlighted; eliminated players dimmed with “out” below a divider. The final screen lists every place as a plain row with a thin divider between rows (no frame), places 1–3 with a small glossy gold, silver or bronze medal before the name; the viewer's place stands big in their own status (owner decision of 2026-12-06, evening). An eliminated player's status panel reads “Out in cut N” instead of effects and shield.
- The cut screen comes into view when a cut happens; its button reads “Keep playing” for a survivor and “Watch” for an eliminated player (D15). At the end of a match the final placement (with one line on how places are decided) replaces the live standings, the in-play wording goes (“Match over”), and the screen offers “Back to the lobby” (the host also “Host another match”).
- A match ended without a result (cancelled by its host or by the system) shows its own end page to host and players (D17): the title, “This match was cancelled by the host.” or “… by the system.”, the reason in plain words, “Back to the lobby” for everyone and “Host another match” for the host. The live arena (“Waiting for the first number”, empty standings) is never shown for an ended match; the lobby lists a cancelled match as “Cancelled” with a link to that page.
- The match header's progress line names the stage, round and draw during a round (“Battle royale · stage 1 (qualification) · round 1 · draw 12”); in the pause after a round it names the ended round with its own stage (“… · round 1 over”) and, once the next stage has begun, that stage as next (“… · stage 2 (elimination) next”). Every dropdown option of the create form is fully readable on a 390 px phone; options leave out what their legend already says (“Draws” → “Timed (every 5.5 seconds)”).
- The host's draw mode is a segmented switch (“Host draws” / “Timed draws”, the active one filled and checked); the seconds field shows for timed draws only, Draw next for host draws only. Draw next keeps 4.5:1 contrast enabled and disabled. The host console shows the same progress line (stage, round, draw) and LIVE badge as the players, with the match log above the standings.
- A classicSeasons symbol shows its icon on the card colour, framed in its season colour; a drawn symbol shows its icon and its name (“Winter”). The lobby lists open and running matches and, for a day after their end, finished ones (“Finished”, opening their result) and cancelled ones (“Cancelled”, opening their end page, D17), newest first.
- The top bar is sticky from 640 px wide; on phones it scrolls away with the page. **Owner decision of 2026-11-24 (kit K43):** the bar's order is the kit's, the theme toggle last (back link, brand, Menu, navigation, account, toggle), the same in every game; folded below 960 px (and where the items need a second row) the Menu button stands beside the brand and the toggle after it, the account row wraps rather than cutting the account chip. With a mouse the page column keeps its width whether or not a scrollbar shows.
- During a running round the player screen shows the current number, the row of drawn numbers and the whole card without scrolling at 1280×800 and 1366×768 and on a 390×844 phone, top bar included (QUICKTEST-GUIDE-2, 2026-11-01): on desktop the ball sits above the drawn numbers beside the card, with status, standings and the log in the side column; on a phone a smaller ball sits beside the drawn numbers above the card, and the rules line moves below the play area. The row of drawn numbers has a fixed height and scrolls, always showing the newest, so a long round does not push the card down. With several cards they may scroll, the ball stays in view. The waiting room shows no host link: the host reaches the console from the lobby's Manage (or, for a test match, the tab the test page opens). **D25 (2026-11-01):** in the arena, “Host console” (shown to a host who plays along; a small secondary button beside the title since D68, on a phone on a line of its own under it since 2026-12-15) opens the host console in a new tab; the player screen stays where it is. **D68 (2026-11-30):** outside the wide page the own card’s cells are at least 44 px; the match head makes the room, a narrow window 568 px high or lower leaves the hint line under the card out of sight, and where the card still does not fit the page scrolls to it.
- **No page scroll during a round (PLAYER-CLARITY, 2026-11-01):** on desktop (1280×720 up to 1920×950) the player screen, the spectator screen and the host console fill the window below the top bar during a running round: ball, drawn numbers, the newest 3 event lines, the whole card (or the watched cards, or Draw next and the draw controls on the console), the status lines and the standings are all in view. The card takes its cell size from the space it has. The standings panel scrolls inside itself; while the viewer's own row is out of view there, a copy of it sits in a strip of its own below the list and never covers another row. **Own place always in view (ARENA-POLISH, 2026-11-01):** the side column never scrolls itself; without any scrolling it shows at least the top 3 standings rows and the viewer's own row whole, at every desktop size up to 1890×850 and 1920×950, even with two active effects and a shield charge. The effect sentences and the seasons line are compact (one line each where it fits); the status and “Patterns this round” scroll inside themselves when the window is too short for them. The letter and the number on the ball take their size from the ball, so they stay inside the circle at every size. On a phone the ball, the drawn numbers and the card(s) stay in view; the rest follows below. The newest 3 event lines (patterns, the viewer's seasons, Season Complete, shield saves, cuts) sit directly below the drawn numbers, newest first; the whole match log opens below them. When the newest line belongs to a newer round than lines below it, a thin separator naming that round (“Round 2”) sits above its lines and the earlier round's lines are dimmed (ARENA-POLISH). The whole match log, newest first, puts each round's lines under a separator naming it once it holds more than one round, without dimming earlier rounds (**D36, 2026-11-02**). A cut line belongs to the round it ended. A survivor's cut screen goes once the next round has drawn its first number. **At a large font (owner decisions of 2026-11-20 and 2026-11-26):** the one-window desktop layouts apply only where the page is at least 48 root-font widths wide (768 px at a 16 px root font, 1536 px at 32 px). Narrower, the player's, the spectator's, the results' and the host's screens stack (the side column below the play area) and the page, or in website mode the game area, scrolls; nothing overlaps. On a phone the player's card is never wider than its box.
- **Specials in plain words:** each active effect is one sentence with the season's name and the ruleset's numbers (“Summer boost: your marks and speed bonus count ×1.5 — 5 more numbers”, “Spring growth: every mark earns extra points, more with each mark — 9 more numbers”, “Winter shield: saves you once at a cut if you are at most 3 places below the line — 1 left”). The Autumn harvest is instant and appears as an event line (“Autumn harvest: +45 points for the marked cells in your row”). The seasons read “Seasons this match: Spring ✓ · Summer ✓ · Autumn · Winter ✓ — all four give +300 (Season Complete)” (an open season is its name alone) with the icons, and a small line says that seasons count over the whole match. A used shield reads “Your Winter shield saved you in cut 1 (you were 2 places below the line)” on that cut's screen and in the status afterwards; the server says how far below the line the player was. Lines wrap, never truncate.
- **Patterns this round (royale):** every pattern of the round's stage with its points; a tick when the viewer's card has it this round; “first: <name> (+50 %)” once someone completed it first (on the arena look “first: <name>” is visible, the bonus is for screen readers), “still open” before (on the arena look a muted “+50 % first” beside the points since 2026-12-07). Classic types keep the prize list, in view as well.
- **The final's notice (D23):** when the final stage begins, every screen (players, players out, spectators, host console) shows above the play area, in the cut screen's style: “Final: all N finalists start at 0 points — the first full card wins.” (worded from the final's win condition: “the first completed pattern wins”, “the most points after N numbers win”). It closes with “Got it” and goes after the final's first 3 draws.
- **Live cards for players who are out and spectators (D24, 2026-11-01):** a player who is out of the match and a spectator see the live cards of the 4 best-ranked players still in, all four on every screen, a phone too (four across where the column holds them, else two by two): on a computer window all four in sight without scrolling, on a phone the page may scroll to reach them (owner decisions of 2026-12-16), ordered by the live standings, each with place and name (at least its first ten characters; the points stand in the standings, owner decision of 2026-12-11), the marks as they happen in the look of a player's own card, and “1 to go: <pattern>” when the card is one number from a pattern that can still score this round (classic: an open prize; the final: the full card). The cards follow the standings order (#1 #2 on top, #3 #4 below) and glide to their new place in about 400 ms when players swap, with no glide under reduced motion (owner decision of 2026-12-07; before, a card kept its slot while its player stayed in the set). Selecting a player still in in the standings shows that player's card alone and larger, with “Back to the top 4”; when that player goes out, the screen goes back to the top 4 with a line saying so. Players still in see no other player's card; the host console is unchanged.
- **The wide match screens (D66, owner decisions of 2026-11-28):** on a desktop page wide enough for columns at the reader's font (at least 52 root-font steps, from 960 px) the following hold; phones and large fonts keep the layouts described above. Text uses the kit's four sizes. A column scrolls only where it holds a long list or the window is too low for it; the page and the game area do not scroll.
  - **Head row:** the title, LIVE (“In progress”) right after it, the progress text, between rounds “Waiting for the host to start round N” (not on the host console, whose own controls say the wait) or “Next round in N s” (on a second line where the row cannot hold it); at the right “Match settings” (this match’s draws and missed numbers; the rules line leaves the screen) and, for a host who plays along, “Host console” on a secondary button.
  - **Notices:** the cut's outcome and the final's fresh start are slim strips in bold body size without a button; the cut's stays through the pause and goes when the next round starts, the final's goes after the final's first draws.
  - **Log:** “Whole match log (N)” is a link that opens the log over the screen, with Close; the newest event lines leave the screen.
  - **Round, a viewer who watches:** left the ball, the last five drawn numbers, “Patterns this round” and the log's link; middle the four followed cards, two by two, a “1” named “1 to go” in a card’s free centre cell (in place of its star); between rounds the followed four stand two by two, their column takes its width first (card heads on one line where the screen has the room) and “Top of the round” the rest, names at least 10 characters (owner decisions of 2026-12-17); right the standings over the full height. No speed window, status box or event lines.
  - **Round, a player still in:** left the ball, the speed window, the newest numbers in up to two rows, the patterns and the log's link; middle the own card; right a short status (name, points, rank; the running effects such as “Summer boost ×1.5 — N more numbers”; the four season marks and “+300” on one line) over the standings.
  - **Between rounds:** left the notice strips and the recap, whose box keeps the tallest card's height, whose head reads “Title · lead” with Previous and Next, whose steps are dots, whose “The cut” names as many as fit two lines and then “and N more”, and whose top three are standings rows; under it the patterns in one line where it fits, “Join the call” (only while a shared call is live; owner decision of 2026-12-07) and the log's link; middle the cards; right the standings. No status, ball, drawn numbers or rules line.
  - **Result:** the placement's list with “Final placement” in bold body size and the explanation under the list, places #1 to #3 whole without scrolling; the card under a heading that says whose and which (“Your card · final”, “Your card · round N · out in cut C”: a player out sees the card as it was at the end of their last round), with a small “Winner's card” button that shows the winner's final card and back (a spectator sees the winner's card); the status (points, place, seasons; no shield line) with the patterns and the log's link. No ball or drawn numbers. The buttons stand in the right column for every viewer (owner decision of 2026-12-16; a player keeps the explanation under the list), keep their width, 44 px high, and wrap as a row where the column is narrow: Back to the lobby (primary), Join the call (only while a shared call is live), Verify this match; the chat strip is 100 px high there (owner decisions of 2026-12-07).
  - **Host console:** the same head row (code, status and progress); round: ball and numbers with “Patterns reached” under them (since 2026-12-07), the draw controls, the standings; between rounds “Start next round” with the draw controls in a column of their own, so nothing covers them, the recap, the standings; result: the placement, the prizes and the log's link.
  - **Lobby:** “Lobby” and its sentence on one line; “My matches” as a dense list with a small “Open”, two rows in sight; match cards two a row or more, the buttons beside the title, LIVE standing for the “Running” chip.
- **The arena look, "A, calm" (owner decision of 2026-12-05), as "A2" since 2026-12-06 (docs/concepts/arena-look.md):** every screen of a live match for a player or a spectator (a round, the watched cards, the pause between rounds, the end of the match outside the kit's result frame; wide and phone, light and dark) stands without frames: the parts on the page background have no border, panel surface or shadow box and are told apart by space and a small uppercase caption (bold, letter-spaced, muted text colour, 14 px at least). The kit's frame (top bar, game bar, dock, buttons, fields, result frame, tokens) is the kit's and unchanged; the playfield is the game's own (owner decision of 2026-11-20). The other screens follow the next bullet; the host console during a running match has the arena look too.
  - **Draw machine and draw ("A2", owner decision of 2026-12-06):** a decoration (hidden from assistive technology), SVG and CSS only: a stage light behind it (a blue studio glow in the dark theme, a soft warm white one in the light theme), a floor shadow, a brushed-steel base with a pillar and two arc legs, a clear acrylic drum (glassy fill, thick translucent rim with a thin white edge and two specular arcs, about 13 balls in the column colours resting and hopping lightly in its lower half), three clear spokes with clamps turning about once in 9 s around a steel hub that does not turn (always, at that calm pace, on every screen alike, also while the drawn ball is shown, and faster only before a draw; it rests only off screen or in a hidden tab; 2026-12-07), and an outlet at the drum's lower right with a clear tube that slopes down to the right on two posts. At 1280×720 with the dock the drum is about 165 px across and the whole left column (machine, current ball, last numbers, patterns) fits without scrolling; it grows with the window; on a phone it is the same drawing scaled down, in windows 800 px high or more (lower ones show the ball alone). On a new draw a small ball drops out of the outlet, rolls down the whole tube, jumps up to the current ball's place, and the real ball grows to full size with a small overshoot and a short squash, then rests; the speed-window bar stays under it. **Fairness rule (owner decision of 2026-12-07, replacing the rule of 2026-12-05):** the draw is visible to play when its ball has landed, and the speed window opens then (§6): the card's drawn ring and glow, the tap, "Last numbers" and the screen-reader announcement come at the landing, the ball alone shows the draw on its way; the speed-window bar appears at the landing and runs the whole window. A screen counts the landing from when the draw's update reached it, not from when it could render the draw, so a busy screen does not start the bar late (decision of 2026-12-08; measured: the bar runs the window ±100 ms from the landing; docs/concepts/arena-look.md). The line under the machine reads “Speed window: N s from when the ball lands”, with the match's own window. The same timing holds with no animation (reduced motion): the ball stands in place at once, the rest follows at the landing. A screen that opens after a draw (a reload, a late joiner) shows it at once. **Timing rule:** one draw's animation lasts min(2.2 s, half the shortest gap between draws of the match's speed) (a live match: its draw interval; an asynchronous one: the catch-up pace of 2 s; host draws: the 2.2 s cap); a draw that follows another within that time, the pause and the end put the ball straight at its final state, and a reload shows it without animation. Under `prefers-reduced-motion` nothing moves and the ball appears in place.
  - **Balls ("A2"):** every ball that is shown is a glossy lottery ball: the column's colour (B spring, I summer, N autumn, G winter, O a strong violet) with a specular highlight at the upper left, darker edges, a soft drop shadow and a white centre disc with the letter and number in dark text (a season ball: its name where it fits, its icon where not). The current ball is about 100 px at 1280×720, the last five numbers (newest first; in the pause the newest five) about 52 px, the B I N G O heads above a card about 36 px; the machine's balls carry no text. Text keeps its floors (14 px at least on the last numbers).
  - **No frames on any screen, one type scale (owner decision of 2026-12-06; docs/concepts/arena-look.md):** no Bingo screen (lobby with My matches, registration, waiting room, the round, the pause, the end outside the kit's result frame, host console, new-match form, leaderboard, account, admin pages, Test a match, the seed check) draws a border, panel surface or box shadow around its own parts; they are told apart by space, a small uppercase caption or a thin divider line. The kit's own parts keep their frame; the controls, alert strips and the log popover keep theirs. One scale: page title 24-28 px bold (28 px at 1280 px, 24 px on a phone), section heading 18 px bold, caption 14 px bold uppercase muted, body 16 px, secondary text 15 px muted; body line height about 1.4. Dense lists (the standings, the lobby's My matches) use rows of 24 px with 2 px between them, and the standings list fills its column down to the chat strip. Text, target and card floors do not change.
  - **Host console during a running match:** the arena look: the machine with the current ball, the speed-window bar, the last numbers and “Patterns reached” on the left (one row per active pattern: name and points; a reached one “first: <name> · draw <n> (<ball>)” and “+N more”; the open ones muted below; a newly reached row glows briefly, not under reduced motion; owner decision of 2026-12-07); Draw next, the host/timed switch and Abort with its reason field in the middle with a short line of help; the dense standings on the right.
  - **Four touches (owner decision of 2026-12-06):** *one to go* (the cells that would complete a pattern of this round wear a golden ring and breathe; the pattern's line pulses once; the server says which cells), *points count up* (the place line's and the standings rows' points roll to the new value in 0.6 s), *machine urgency* (in the last second of the speed window the spokes whirl and the speed-window bar reddens slightly), *ball rain* (small balls fall over the cards for about two seconds when the player wins the full card or the final). Purely visual: no change to timing, scoring or the fairness rule; off under reduced motion (the one-to-go ring stays).
  - **The card:** round cells with a soft fill and no border; a marked cell becomes a glossy ball in its column's colour (dark number) that drops in from above with a small bounce in about 0.55 s; every cell follows one rule (owner decision of 2026-12-06): not drawn, a plain grey cell (a season cell shows its season icon and a thin ring in its season colour, grey until marked); drawn and not marked, a golden pulsing ring with a dot in its corner and a slow pulse (a shape and a motion, never colour alone). Cells grow with the fit where there is room (58 px at 1280×720 in the owner's picture) and keep their floors (a card's numbers never under the kit's text floor of 14 px, `wideCards.css:47`; cells never under the kit's target floor of 44 px, `wideCards.css:66`, on the wide page and on a phone alike). Watched cards look the same.
  - **Patterns this round:** a plain list: a circle (an outline while open, filled with Autumn and a dark check once the viewer has it), the name, beside the points a small muted "+50 % first" while it is open or, once someone completed it first, a small grey check and "first: <name>" without a bonus hint (visible, 14 px, muted; the whole sentence is for screen readers; owner decision of 2026-12-07), the points at the right; a won line is bold in the text colour, an open one muted. When the viewer wins a pattern a pill over the cards (a status, 2.4 s: it scales in, floats up and fades) says "First <pattern>! +<points>" if they were first, else "<pattern>! +<points>", with the points the server awarded (the first bonus included).
  - **Status and standings:** the viewer's place large ("21st") with the rank line below it; the standings as a plain list in the kit's scroll box (the first 3 rows always in view); the viewer's own row on a light glass (not sticky: out of view, the kit's strip below the list shows it; a row that stuck over the list would cover the rows it passes); a player who moved up since the draw before slides up about 18 px with a short golden glow (about 1.2 s) and wears a golden "▲" ("moved up") until the next draw. Only changing rows animate. The chat strip keeps the kit's height (except on the final result page, 100 px since 2026-12-07).
  - **No scrollbar in the play columns (owner decision of 2026-12-07):** on the player's, the player out's, the spectator's and the host's screens, in every stage, the left and the middle column never scroll and show no scrollbar at 1280×720, 1278×629, 1366×768, 1920×950 and 1915×1008 with the docked chat, light and dark; "Last numbers" stand beside the drum under the current ball. Only the standings scroll, inside their own box with the thin bar and the kit's fade, and the viewer's own row shows whole with its points.
- All animations respect `prefers-reduced-motion`; all sounds are off by default and toggleable.
- Accessibility target: WCAG 2.2 AA — numbers readable at 200 % zoom, colour is never the only carrier of meaning (season icons have shapes), full keyboard play in manual mode.

## 14. Out of scope for v1

- Anything with monetary value: purchases, wagers, payouts, token transfers, wallets.
- Native mobile apps (the web client is responsive and installable as a PWA).
- Player-created private matches with custom rules (admins and organizers create matches).
- Languages other than English.
