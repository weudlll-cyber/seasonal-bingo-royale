# Step A inventory: what Bingo would do to adopt the kit's Panel, Ranking, Podium, head and bars (kit v0.70.0)

Written 2027-01-01, read-only: no file other than this page was changed, nothing was switched, no check was run. Sources: the
kit's adoption list for v0.70.0 (Bingo section), the kit's code on `next/v0.70.0` (`src/react/Panel.tsx`, `Ranking.tsx`,
`Podium.tsx`, `ScrollBox.tsx`, `css/panel.css`, `ranking.css`, `podium.css`, `scroll-box.css`) and Bingo's working tree
(`chore/night-0101`: master content plus the bench files). Paths are under `apps/web/src/` unless shown. Line counts are `wc -l`.
"Game screen" is the owner's definition: arena, host console and spectator screen during play; everything else is "other page".

Reading the tables: **Row** is TRUE when the line count and every quoted range still hold, CHANGED when a number or range is
different (the new one is given). **Share** is my reading of the real code: WHOLE (the file goes), PART (some lines go, the rest
stays), STAYS (no block replaces anything), ADOPT (adopt-only, nothing deleted). Where the list's claim of what goes is wrong, the
Notes column says so.

## What step A did (branch `chore/step-a`, 2027-01-01/02)

The tables below are the read-only inventory as it was written; this section says what became of it.

- **Ranking and Panel:** `components/PlayerRanking.tsx` (new, Bingo's row body inside the kit's `Ranking`) carries the standings, the final
  placement, the recap's top three and climber; `components/RankRow.tsx` is deleted, `results.css` lost its row rules, and the
  wide-screen rules follow the kit's classes (`.sk-rank-row`, `[data-sk-own]`). `Standings` is a `Panel` around it. Needs 1 (ids and
  classes: passed through `attrs`), 2 (test id on a wrapper), 3 (`#n` through `placeText`), 5 (`useRising` in the row body), 6
  (`--name-floor` on the panel, `--note-floor` on a wrapper), 7 (`names="ellipsis"` plus the name box), 8 (`dividerHidden`), 9 and 12 met
  with the kit's v0.70.0 options (K364). Need 4 (the moved mark) is the kit's triangle.
- **Podium:** `components/Podium.tsx` is deleted; the recap uses the kit's `Podium` with `tone`, `figure` and `cheer={false}`;
  `podium.css` keeps the three step heights. The kit's narrow rows form has no season colours (need 13, stays the kit's look).
- **Panels:** `PatternsPanel`, `RecentEvents`, `AwaySummary`, `PrizeList` and both forms of the recap are the kit's `Panel`
  (`scroll={false}` where a body never scrolls, need 10; `aria-label="Round recap"`, need 11). `OwnerStatusPanel` stays (need 12: its root is
  the tab stop and the id carrier); `DrawControls` has no heading and nothing to delete, left as it is.
- **Head and bars:** `DockedChat` marks the page with `markPage`; `useDockedPage` is gone.
- **Stays Bingo's:** the leaderboard table (need 15, B15), `useRankMoves`, the slide and glow CSS, `narrowNames.test`, `slideRows.test`.
- **Two rules the wide screens needed** (the kit's blocks hide their content's width from a column sized by its content): the kit's
  `.sk-ranking` is a size container and its row's body track is `minmax(0, 1fr)`, and a panel's scroll box in an `auto` track counts 0
  wide. `wideBase.css` and `wideColumns.css` carry the three overrides, each with its cause.
- **Four more rules the fit needed** (found by the Sweep and the bench, BACKLOG "The screen bench"): the ranked lists carry
  `sk-dense-list` again (`PlayerRanking.tsx`); a wide screen's row has no padding above and below, its height is its token (`wideBase.css`,
  `.wide .sk-rank-row`); the host's play column is in the one rule of columns that count their panel's words (`wideColumns.css`);
  the row keeps master's 0.4 rem at its sides, so places and points stand clear of the own row's plate (`playerRanking.css`); on the
  wide screens its place track, its sides and its body's gap are the fit's steps (`2.4em`, `--w-gap`, as master's), not rem, because the kit's fit
  judges a screen's width too (at 1024x600 the rows were too wide and the whole screen scrolled), and its height keeps the dense
  list's 4 px (`0.25rem`), not the fit's gap (`wideBase.css`, `widePanels.css`).
- **Kit findings, nothing worked around:** the headless Panel (66 px against the probe's 77), the compact recap's ranking row (31 px
  against 36), the Podium rows form (no season colours, a long name wraps), the emblem in the bench's arena pictures.
- **Not done in step A:** account and admin pages (no recording yet, adopt-only rows), the leaderboard table.

## The heavy findings of step A

The owner's view (`what=heavy`) on head 7d3fc7d against master's run 53136494116. The owner view now prints a trace behind every
window with a finding (`e2e/ownerViewTrace.ts`: each column's parts, texts cut by an ellipsis, Previous/Next, the widths the fit
judges, and the kit's last "least rows" reading taken by hand at the floor).

- **Ellipsis in royale-watched** (round2-between, 1920x950, interlude-card-top, "Preview_Member (you)", fit 1.43): FIXED, Bingo's own.
  Cause: a wide ranked row took the kit's column gap (`var(--sk-space-1)`, 12 px at fit 1.5) and a 2.5 em place track; master's row
  has a 6.4 px gap and a 2.4 em track, so the row had 14 px more chrome and the name box (text 169 px) got 166 px: cut by 3 px
  (`span.sk-rank-body`, the kit's `overflow: hidden; text-overflow: ellipsis`). Now `.wide .sk-rank-row` has `2.4em minmax(min-content,
1fr) auto` and `column-gap: var(--w-gap)` (`wideBase.css`). Bench (1920x950, interlude, row 345 px): name box 167 px before,
  181 px after. Heavy runs 53288469943 and later: the line is gone.
- **Classic at 1024x600, final-result, round1-between, round2-running** (the website window; docked main 337 px, 387 px on the
  final result): NOT a fault of a part. Measured with the bench at 1024x337 and with the trace on GitHub (runs 53286145719 to
  53292640414): the columns' least heights are equal on master and on the branch for every recording (result 193.4, host result
  191.0, interlude 187.0, arena 193.4, host 191.0; the bench at master b8e849e and at the branch give the same numbers), and the
  grid's room at the floor is 290.6 px against columns of 288.0 and 290.4 px: 0.2 px of slack, on master as on the branch. With no
  slack the kit's fit lands on either side of the floor from one run to the next: classic was red, green, green, partial, green, red
  on identical code (53249831412, 53247599724, 53286145719, 53288469943, 53290578875, 53292640414); master had one sample (15
  findings, all final-result). The final result is over at the floor on master too (the main scrolls 34/31/77 px at 1024x600 in
  host/in/spectator). The change 5d86b13 (`flex: none`) is not the cause (it was reverted in 7d3fc7d and is not re-applied). No
  column part of Bingo is taller than master's; nothing is changed for it. Open question with a proposal: OPEN.md.
- **royale-timed "cut"/"top": Previous/Next clipped** appears only on the runs where the whole scene is in scroll mode at 1024x600
  (runs 53247599724, 53288469943; not in 53286145719, 53290578875, 53292640414): the same knife-edge (left column 287.6 px against
  a grid room of about 282 px in the "top" trace). Same decision as the classic floor.
- **Climber scene, round2-between at 1024x600 (royale, royale-timed, royale-watched): master's own behaviour** (STAYED). At the floor
  the three columns' widths (278 + 263 + 402 + gaps) exceed the room of 952 px (names up to `--name-room`, four 16 px season rings,
  a note, the moved mark); master's trace has the same root 530 px against 337 px.
- **`final-result | in | 1280x720 / 1920x950` (royale, royale-timed): the docked main scrolls 0/2 to 0/6 px**: new windows against
  master, whose run has the 1366x768 one only (0/6). Fit 1.16 to 1.28, root 497 px in the main of 497 px. Sub-pixel scroll of the
  main by the kit's fit (tolerance 0.05 px), recorded, not changed.
- **The ellipsis of royale-watched came back once** (heavy run 53305736214 on 149416b; round2-between, 1920x950, `in`, "Preview_Member
  (you)"; absent in the runs 53288469943, 53290578875 and 53292640414, after the fix of the row's tracks). Trace: fit 1.29 (the
  scene had both cut-screen notices, so the left column is 623 px high), recap row 428.8 px = place 48.0 + figure about 165 + gaps, the
  body 195.2 px for a 200 px content (figure 25, name 169, moved mark), the name box 165 px for a 169 px text: cut by 4 px in
  `span.rank-name` (`.interlude--compact .rank-name`, `widePanels.css`: `flex: 1 1 0; min-width: 11ch; contain: inline-size;
overflow-x: clip; text-overflow: ellipsis`, the owner rule of 2026-12-14: where the columns lack room a recap name ends in "…"). The
  row's budget is not smaller than master's: master's recap row was `flex` with `gap` and `padding` of 0.4 rem (6.4 px fixed) and a
  2.4 em place; the branch's is a grid with `--w-gap` (5.2 px at fit 1.29), 2.4 em, and the same figure parts. So this is the
  designed ellipsis at a knife-edge of 4 px with that run's data (a climber with the moved mark, both notices), not a fault of a
  part; master's one sample did not have that scene. Not changed (a change would be a second mechanism on the owner's rule). Open
  question with a proposal: OPEN.md.
- **Heavy run 53305736214, the rest**: the 1024x600 floor scenes flip again (royale, royale-timed and royale-watched round2-running
  `host`: 15, 15 and 16 clipped spans; the same scenes were red in the earlier runs and the floor analysis above covers them: the
  same 0.2 px knife-edge, master had a round2-between host one), and `final-result | in | 1366x768` stays (master has it too). New
  windows against master with 0 to 6 px of main scroll: `final-result | in | 1920x950` (royale, royale-timed), `final-result | out |
1280x720` (royale-timed).
- **Fit audit, spectator 1280x720 at 20 px: names "cut"** (CI `e2e (chromium)`, runs 53292647538 and 53297572038; it showed on the
  branch since the name button became the kit row's body, the PR's own CI, not a nightly): FIXED, Bingo's own. Cause: the name
  button's line was the touch target, a fixed 24 px (`playerRanking.css`, `.rank-name-btn`, `line-height: var(--sk-min-target)`),
  while the fit sets the text to 21.4 px (fit 1.07 at a 20 px root font) whose text box is 26.0 px; the button also clips its
  sides (`overflow-x: clip`, for the ellipsis), so the probe reads the 1 px over the button at top and bottom as cut text (all 11
  standings rows). Master's standings button was `inline-flex` with a minimum height of 24 px, so it grew with its text and no
  clip lay over it. Now `line-height: max(var(--sk-min-target), 1.25em)`: the touch target or the text's own box. Measured in
  the real match (11 players) at every size and font of the spec: no scrollWidth cut at any step, the text box 24.0 / 26.0 px
  against the button's 24.0 px at 16 / 20 px; after the change `playerFit.spec.ts` "round screens" passes locally.

## Summary

| Count                      | Panel | Ranking | Podium | Head and bars | All |
| -------------------------- | ----- | ------- | ------ | ------------- | --- |
| Rows (one file each)       | 14    | 22      | 13     | 5             | 54  |
| Row TRUE                   | 11    | 13      | 9      | 2             | 35  |
| Row CHANGED                | 3     | 9       | 4      | 3             | 19  |
| Share WHOLE                | 0     | 0       | 1      | 0             | 1   |
| Share PART                 | 9     | 15      | 5      | 2             | 31  |
| Share STAYS                | 0     | 6       | 7      | 3             | 16  |
| Share ADOPT (no deletion)  | 5     | 0       | 0      | 0             | 5   |
| Gone (n/a)                 | 0     | 1       | 0      | 0             | 1   |
| Game screen                | 12    | 18      | 4      | 3             | 37  |
| Other page                 | 2     | 3       | 9      | 2             | 16  |
| Not applicable (gone file) | 0     | 1       | 0      | 0             | 1   |

- The list says 12 files go whole (1,186 lines). In the tree 1 goes whole (`components/Podium.tsx`, 57 lines). Eleven of the 12 are
  PART or STAYS: PatternsPanel, RecentEvents, AwaySummary, thinScrollbars.css, scrollRegions.test, Standings, RankRow,
  podium.css (PART); useRankMoves, narrowNames.test, slideRows.test (STAYS or mostly). Reasons are in the rows.
- Five "checked and left out" files: all TRUE (section "Left alone / noticed").
- Needs the blocks cannot meet as written: **15** (section "Needs the blocks cannot meet").
- Not in the list at all: 17 e2e files read Bingo's row classes and test ids (need 1); about 14 unit test files do too.

## Panel (K322)

Kit block: `Panel` (`../seasonal-kit` `src/react/Panel.tsx:69-115`): `<section data-sk-block="panel">`, optional `<h{level}>`, one
`aside` slot, a body that is always a `ScrollBox` div and a named tab stop while it scrolls (:85, :105-111), a `foot`, `look`
card/inset/plain, `tone`, `leastRows`; extra section attributes pass through (`...rest`, :70-82, :92); `aria-label` and
`aria-labelledby` are omitted from the props (:50).

| File                                          | Now (list) | Row     | Share | Screen      | What goes / what stays (from the code)                                                                                                                                                                                                                |
| --------------------------------------------- | ---------- | ------- | ----- | ----------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| components/PatternsPanel.tsx                  | 126 (126)  | TRUE    | PART  | game screen | Goes: the wrapper `section` and `h3` (:40-52). Stays: `PatternRow` with tick, "one to go", `FirstBy` (:55-126). The list's "whole" is wrong. Needs 10, 1.                                                                                             |
| components/RecentEvents.tsx                   | 102 (102)  | TRUE    | PART  | game screen | Goes: the outer `section` (:39, :61), no heading (named by `aria-label`). Stays: newest lines, round separators, `LogRounds`, `details` log with `max-height: 12rem` (matchSide.css:219-224); that scroller is a `ScrollBox`, not a Panel. Not whole. |
| game/AwaySummary.tsx                          | 124 (124)  | TRUE    | PART  | game screen | Goes: the JSX :105-122 (`section`, `h2`, Dismiss). Stays: `useAwaySummary` fetch/seen logic (:66-97) and `awayLines` (:50-62). Dismiss is in the head today (:111-116), so `aside` keeps its place; `foot` would move it. Not whole.                  |
| components/Playback.tsx                       | 139 (139)  | TRUE    | PART  | game screen | `PrizeList` :102-139 is TRUE (38 lines): `section`+`h3` go, the `ol` rows stay. The Test-a-match part :1-101 stays and is an other page (quick test). Needs 9.                                                                                        |
| components/matchSide.css                      | 266 (266)  | CHANGED | PART  | game screen | `.side-panel, .standings-panel` :104-109 TRUE (rule :105-108). Match log: the list says :211-231, now :211-230 (summary :211-217, scroller :219-224, list :226-230). Pattern rows :110-157, effect lines :68-103, event lines :158-210 stay.          |
| frameless.css                                 | 40 (40)    | TRUE    | PART  | game screen | `.rank-name-btn` / `.rank-name a` focus :36-40 TRUE (the kit's row would carry other classes). Focus rules :23-34 stay.                                                                                                                               |
| thinScrollbars.css                            | 41 (41)    | TRUE    | PART  | game screen | The list says whole, nothing stays. Wrong: every selector is `:where/:is(.wide-col, .away-summary, [data-testid='match-log'])` (:21, :27, :32, :38) and `.wide-col` is Bingo's column, not a Panel. Only `.away-summary` and `match-log` could go.    |
| game/wideBase.css                             | 270 (270)  | TRUE    | PART  | game screen | "Column never scrolls" :60-73 and `.wide .sk-panel` :174-176 TRUE. Also `.wide > .away-summary` :45-50 (`max-height: 40%`, own scroll) which the list does not name; with a Panel the body scrolls, not the section. Rest of file stays.              |
| components/scrollRegions.test.tsx             | 119 (121)  | CHANGED | PART  | game screen | The list says whole, moves into the kit. Wrong: it tests Bingo's `DrawTicker` (:47-53), `PlayerPills` (:65-77) and `OwnerStatusPanel` (:88-104), which no block replaces. Only Standings :55-62, patterns :79-86, prizes :107-118 are rewritten.      |
| components/OwnerStatusPanel.tsx               | 257 (260)  | CHANGED | ADOPT | game screen | Path in the list lacks `components/`. The `section` is itself the tab stop (`ref={stop}` :72-82) and carries `owner-status-<id>` (:77). Need 12.                                                                                                      |
| components/DrawControls.tsx                   | 86 (86)    | TRUE    | ADOPT | game screen | `section role="group" aria-label="Draw control"` (:35), no heading. Path lacks `components/` in the list. `Panel` with `label` would fit; nothing deleted.                                                                                            |
| game/Interlude.tsx                            | 270 (270)  | TRUE    | ADOPT | game screen | Two `section`s named "Round recap" (:88, :127) whose `h3` is the card title (:92, :134), with `aria-live="polite"` (:89). Needs 11.                                                                                                                   |
| admin/* (AdminOverview, AdminTestRounds, ...) | exists     | TRUE    | ADOPT | other page  | Not read line by line; the files named by the list exist (`admin/` has 17 source files). Adopt-only.                                                                                                                                                  |
| account/AccountPage.tsx                       | exists     | TRUE    | ADOPT | other page  | Exists; contains `sk-panel` (3 hits). Adopt-only.                                                                                                                                                                                                     |

## Ranking (K323)

Kit block: `Ranking` (`src/react/Ranking.tsx:227-261`). List form: `ol.sk-rank-list` of `li.sk-rank-row` = place cell, body, optional
figure (:154-180); table form (:182-225). Row marks are fixed: `data-sk-row/place/own/out/moved/medal` (:94-103). `groups` put an
`li.sk-rank-divider` before a group's first row (:131-139). `moved` is a boolean per row; the block draws a CSS triangle and
reads `movedLabel` (:119-129, `css/ranking.css:140-159`). Props the block accepts on the root: `id`, `className` only (:51-74). The
scroll box is the block's own `div` and the tab stop, named by `label` (:228, :251); `scroll={false}` removes it.

| File                                 | Now (list) | Row     | Share | Screen                            | What goes / what stays (from the code)                                                                                                                                                                                                                   |
| ------------------------------------ | ---------- | ------- | ----- | --------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| components/Standings.tsx             | 182 (182)  | TRUE    | PART  | game screen                       | Goes: the panel/`ScrollBox` JSX :76-103. Stays: row building and `filter(i < rows \|\| isOwner)` (:59-60), `rowFloors` (:111-117), `rowNote` incl. "out in cut K" (:132-151), `PlayerRow` with `onFollow`/`href` (:153-182). Not whole. Needs 1-3, 6, 9. |
| components/RankRow.tsx               | 170 (170)  | TRUE    | PART  | game screen (also FinalPlacement) | Becomes the row body renderer: `PlayerBust`, `RankName` (button/link), `SeasonSet`, note, "out" pill, `noteFloor` (:40-43) stay. Goes: the `li`, `rank-num`, `MovedMark`; `useRising` (:78-92) cannot move into a callback (need 5). Needs 3-5, 8.       |
| components/useRankMoves.ts           | 42 (42)    | TRUE    | STAYS | game screen                       | The list says whole "if `Ranking` offers the moved mark". It offers a boolean per row (`Ranking.tsx:32-33`) and compares nothing; the draw-to-draw order comparison is this hook. Stays.                                                                 |
| league/LeaderboardPage.tsx           | 208 (201)  | CHANGED | PART  | other page                        | Goes: `BoardTable` :167-208 (42 lines, not the whole file). Stays: periods, fetch, `ruleText`, "Show more" state (`useBoardRows` :141-154), "Your place" (:125-130), bust, `StepBadges`. Needs 1, 2, 15.                                                 |
| components/results.css               | 295 (295)  | TRUE    | PART  | game screen (also final list)     | :42-230 TRUE, but a part stays inside it: `.rank-name` nowrap :96-102, `.rank-note` floor :152-156, `.rank-moved:empty` :185-189 follow the kit's classes; `.rank-medal` :115-139 and `.rank-out` :191-197 stay. Cut :16-41 etc. stay as listed.         |
| components/matchSide.css             | 266 (266)  | TRUE    | PART  | game screen                       | Standings :232-266 TRUE (35 lines): `.rank-list` flex :242-246, `.rank-group` :248-254, `.rank-name-btn` :256-265.                                                                                                                                       |
| game/widePanels.css                  | 263 (263)  | TRUE    | PART  | game screen (+ final list, recap) | :176-250 TRUE, but "nothing stays" is wrong: `--name-floor`/`--note-floor` :184-190, the `--name-room` ellipsis :196-204 (owner rule, K177) and the recap name ellipsis :216-223 have no kit equivalent (needs 6, 7). :225-250 final/recap rows.         |
| game/wideBase.css                    | 270 (270)  | CHANGED | PART  | game screen (+ result)            | List says standings ~:60-127. Now standings :75-125 (:60-73 is the Panel part, counted twice); `.wide .sk-result` :133-163 TRUE; final list :254-270 TRUE. :119-121 holds `.pattern-name`, not ranking.                                                  |
| game/arenaStatus.css                 | 245 (245)  | CHANGED | PART  | game screen                       | :175-215 TRUE as a range, but only :175-185 (zebra off, own row) is plain ranking look. :187-208 (slide, glow, opaque layer) and keyframes :217-245 are the slide the kit does not do (need 5): they stay.                                               |
| league/league.css                    | 188 (188)  | TRUE    | PART  | other page                        | :43-121 TRUE (79 lines): table, dense rows, phone view hiding columns :99-110, `.is-own` :117-120. The phone rule is need 15.                                                                                                                            |
| components/results.test.tsx          | 78 (80)    | CHANGED | PART  | game screen                       | "Ranked rows" :25-67 (own row `is-own` :65, medals, divider) are rewritten; ticker :68-72 and log :74-78 stay.                                                                                                                                           |
| components/clarity.test.tsx          | 344 (346)  | CHANGED | PART  | game screen                       | The list's ":245-277 ~33" does not match. Standings tests are :183-270 (grouped :183-211, rows :213-235, least widths :237-270, about 88 lines); patterns :48-80 belong to Panel, event lines :124-165 too.                                              |
| game/pinnedCopyRow.test.ts           | gone (27)  | TRUE    | n/a   | n/a                               | File does not exist in the tree. Confirmed.                                                                                                                                                                                                              |
| game/narrowNames.test.ts             | 39 (39)    | CHANGED | PART  | game screen                       | The list says whole, `--name-room` "in widePanels.css :28". Wrong: it is :198; and only the first `it` (:21-29) locks that. The second (:31-38) locks `.wide .owner-status-head > strong` in matchSide.css:54-62, which stays.                           |
| game/leastRows.test.tsx              | 79 (81)    | CHANGED | PART  | game screen                       | Standings check :67-72, prizes :57-65, open match players :48-55, "no stylesheet floor" :73-. Standings check is the one the kit's `leastRows` default covers.                                                                                           |
| game/slideRows.test.ts               | 49 (49)    | TRUE    | STAYS | game screen                       | The list says whole "if the block owns the move". The block does not own it (need 5): the test reads `arenaStatus.css` slide rules (:32-47), which stay. Stays.                                                                                          |
| components/noNameBadges.test.tsx     | 127 (138)  | CHANGED | PART  | game screen                       | "no badges": standings :83-89, result row :90-109 (the list said :90-110, ~21 lines); waiting room :110-116 and leaderboard :117-127 stay. The `.standings-panel .rank-row` query (:86) must change.                                                     |
| components/ownerStatusFloors.test.ts | 37 (37)    | TRUE    | STAYS | game screen                       | The "no list floor in a stylesheet" check :33-36 reads `wideFloors.css` text and stays true; the other two checks are the status's. Nothing to delete.                                                                                                   |
| league/league.test.tsx               | 290 (254)  | CHANGED | PART  | other page                        | Leaderboard case :106-131 (`getAllByTestId(/^league-row-/)` :120, `is-own` :123) rewritten; routes, profile, account, links :264-290 stay.                                                                                                               |
| standingsOrder.ts                    | 35 (35)    | TRUE    | STAYS | game screen                       | Order rule; the server's order is only compared. (Place is `indexOf + 1`, noticed below.)                                                                                                                                                                |
| standingsOrder.test.ts               | 68 (68)    | TRUE    | STAYS | game screen                       | Tests the order.                                                                                                                                                                                                                                         |
| components/CountUp.tsx               | 66 (66)    | TRUE    | STAYS | game screen                       | Lives in `components/`, as the list says. Goes into the figure slot unchanged.                                                                                                                                                                           |

## Podium (K324)

Kit block: `Podium` (`src/react/Podium.tsx:140-152`). `placed` up to three `{ key, place, name: string, figure?, note? }` (:22-28); step
is `li.sk-podium-step` with `data-sk-place/slot/viewer` only (:76-82); the note stands inline after the name (:84-87); `winners`
and `prizes` plaques. Steps are the neutral surface with a medal-token top border (`css/podium.css:142-161`), heights from
`--fit * 4rem` (:36-40), the viewer's figure cheers (:104-106). Rows below a 24 rem container (:109).

| File                          | Now (list) | Row     | Share | Screen      | What goes / what stays (from the code)                                                                                                                                                                                                       |
| ----------------------------- | ---------- | ------- | ----- | ----------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| components/Podium.tsx         | 57 (57)    | TRUE    | WHOLE | game screen | Only `InterludeCards.tsx:25` imports it. `PlayerBust` goes to `figure`, `SeasonSet` and note to `note`. `href` is unused by the one caller (no `href` at InterludeCards.tsx:69-75). Needs 1, 13, 14.                                         |
| components/podium.css         | 133 (134)  | TRUE    | PART  | game screen | The list says whole and also that "season colours of the steps" stay: that is :37-53 (autumn/winter/spring step backgrounds), plus own outline :55-58 and the season ring :128-133. Bingo keeps about 27 lines (need 13).                    |
| components/FinalPlacement.tsx | 202 (202)  | TRUE    | PART  | other page  | `RankRows` :98-146 is now :98-144 (block :116-144, `--note-floor` :124, TRUE) -> Ranking inside `ResultFrame` (:68). `ResultFrame` is already the kit's. The list's "top 20 plus own" is wrong here: every place is shown (:58-59).          |
| game/InterludeCards.tsx       | 174 (174)  | TRUE    | PART  | game screen | Goes: `TopCard` :68-93 (podium or compact rows) and `ClimberCard` :95-111 (range now known). Stays: cut names :113-155 (`data-sk-own` on a `li`, :147), seasons card :157-174, facts.                                                        |
| game/ResultSide.tsx           | 37 (37)    | TRUE    | STAYS | other page  | The list says "part or whole". Nothing to replace: `PlacementRule` and `EndActions` (:33-34). A Panel would add a wrapper, not remove lines.                                                                                                 |
| game/wideFloors.css           | 72 (72)    | TRUE    | STAYS | other page  | The list says :17-54 final-slot floor (kit :27-37, :39-57). Those lines style `.sk-result`, the kit's `ResultFrame`, which Bingo already uses; :17-23 is the standings panel (Ranking/Panel), :55-72 prize rows (PrizeList). No Podium line. |
| game/finishedPhone.test.tsx   | 108 (119)  | CHANGED | PART  | other page  | Placement note test :104-108 reads the "out in cut K · P pts" note and the no-break space, which stay as project text; the own-place cases :82-102 may need the new row markup.                                                              |
| game/resultSide.test.tsx      | 83 (94)    | CHANGED | STAYS | other page  | Button and rules-line cases (:66-83) only; no rank or podium markup is read.                                                                                                                                                                 |
| game/interlude.test.tsx       | 276 (282)  | CHANGED | PART  | game screen | Recap cards :91-122, climber :124-142, `recap-top-N` and `is-own` at :98-102 and :256. Timing, motion, who-sees-it stay (:144-276).                                                                                                          |
| game/EndActions.tsx           | 48 (48)    | TRUE    | STAYS | other page  | In `game/`.                                                                                                                                                                                                                                  |
| game/ResultCard.tsx           | 138 (138)  | TRUE    | STAYS | other page  | In `game/`.                                                                                                                                                                                                                                  |
| components/FinalNotice.tsx    | 81 (81)    | TRUE    | STAYS | other page  | Unchanged.                                                                                                                                                                                                                                   |
| game/wideColumns.css          | 170 (177)  | TRUE    | STAYS | other page  | 170 lines (the list's 177 is the kit's old count).                                                                                                                                                                                           |

## Head and bars (K327, K326, K325)

Kit: `DockedScreen markPage` (`src/react/DockedScreen.tsx:31, :165-183`): `true` marks `#root`, a selector string marks its nearest
match.

| File / item          | Now (list) | Row     | Share | Screen                                             | What goes / what stays (from the code)                                                                                                                                                                                                 |
| -------------------- | ---------- | ------- | ----- | -------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| shell/DockedChat.tsx | 80 (80)    | CHANGED | PART  | both: lobby other page, match and host game screen | `useDockedPage` :47-56 TRUE (10 lines) goes. Its call is at :67, not :69. `shell/dockedChat.test.tsx:160-169` reads `sk-docked-page` on `#root` and keeps working with `markPage`.                                                     |
| shell/shell.css      | 119 (127)  | CHANGED | PART  | game screen (fit-window rules); rest other page    | `#root.sk-docked-page > .shell-main` :43-45 TRUE; `.sk-docked:has(...)` strip :51-53 TRUE; fit-window sizing :60-79 TRUE. The 150 px value is `:root` :22-24 (the list: :23-25). Whether `markPage` replaces :60-79 is the kit's call. |
| shell/Header.tsx     | 135 (135)  | TRUE    | STAYS | other page                                         | Confirmed: no `useFocusMode`, `focus-mode` or `sk-bar-lead` anywhere under `apps/web/src`.                                                                                                                                             |
| shell/header.css     | 24 (22)    | CHANGED | STAYS | other page                                         | 24 lines now.                                                                                                                                                                                                                          |
| strip limits         | n/a        | TRUE    | STAYS | game screen                                        | `DOCK_STRIP` has no Bingo copy: the values are CSS (`--sk-dock-strip-height` 150 px :22-24, 100 px :51-53) and no TypeScript names them.                                                                                               |

## Needs the blocks cannot meet

Format: `N. need — Bingo file:line — kit file:line — consequence`. Kit paths are in the kit repository at `next/v0.70.0`.

1. Per-row ids and classes: `data-testid="standing-<id>"`, `data-points`, `data-seasons`, `data-eliminated`, classes `rank-row`, `is-own`, `is-out`, `is-moved`, `rank-num`, `rank-name`, `rank-note`; the same for `final-row-N` + `data-place` + `data-account`, `league-row-<name>` + `data-name` + `data-rank`, `recap-top-N` + `data-points` — Bingo `components/Standings.tsx:174-179`, `components/FinalPlacement.tsx:158-162`, `league/LeaderboardPage.tsx:184-190`, `game/InterludeCards.tsx:74`, class names `components/RankRow.tsx:97` — kit `src/react/Ranking.tsx:94-103, :166` (fixed `data-sk-*` marks, fixed `sk-rank-row`), `src/react/Podium.tsx:76-82` — no prop passes attributes or a class to a row or step; about 17 e2e files (for example `e2e/playColumns.spec.ts:106-138`, `e2e/layoutChecks.ts:89-91`, `e2e/acceptance/snapshot.ts:79-103`, `e2e/acceptance/leagueScreens.spec.ts:28-32`) and about 14 unit test files read them, so every one of them moves to the kit's `data-sk-*` marks and the first-cell text, or the row loses its identity.
2. Test ids on the list box: `data-testid="standings"` on the scroll list, `leaderboard-rows` / `leaderboard-around` on the table — `Standings.tsx:90`, `LeaderboardPage.tsx:172` — kit `Ranking.tsx:51-74` (only `id`, `className`; no rest props; the `shared` object :243-248 is closed) — the id has to move to a wrapper element or to `id`; `e2e/adminScreens.spec.ts:56` and `scrollRegions.test.tsx:59` use `getByTestId('standings')` as the scrolling list itself.
3. Place text "#4": the visible character `#` before the number — `components/RankRow.tsx:107` — kit `Ranking.tsx:120-128` (`Place` prints the bare number, no render prop) — a block swap changes the visible text of every standings and final row from "#4" to "4" unless the project overrides it with CSS `::before` on `.sk-rank-place` (the table head "#" at `LeaderboardPage.tsx:175` is fine through `placeHead`).
4. Moved mark: a "▲" glyph with `role="img"` and `aria-label="moved up"`, plus a kept-empty slot so a row never grows when its player moves up — `RankRow.tsx:126-136`, `results.css:185-189` — kit `Ranking.tsx:119-128` and `css/ranking.css:140-159` (CSS triangle in the place cell, a hidden `movedLabel` text, no reserved slot) — shape, position and accessible name change; the place column no longer reserves the mark's width, the column the fit measured can move (owner rule of 2026-12-14).
5. Slide, glow and the played-match motion mark: the moved row gets `is-moved`, `data-sk-motion` for the length of the 1.2 s animation (`useRising`, a hook with a timer and `useReducedMotion`) and slides 18 px above its neighbours — `RankRow.tsx:72-105`, `game/arenaStatus.css:187-208, :217-245`, `game/slideRows.test.ts:30-48` — kit `Ranking.tsx:166` (`li` is built inside the block; `renderRow` fills only `span.sk-rank-body` :170, and a hook cannot run in a `renderRow` callback) and no motion in `ranking.css` — the slide, the glow and the K171 mark stay unreachable; `useRankMoves`, `useRising`, the arena CSS and slideRows.test stay Bingo's (the list's "whole" for these three is wrong).
6. Least widths of a name and of the points from all players: `--name-floor` on the panel, `--note-floor` on the panel or the final list — `Standings.tsx:106-117, :81`, `FinalPlacement.tsx:119-127`, `results.css:152-156`, `widePanels.css:184-190` — kit `Ranking.tsx:51-74` (no `style`; Ranking is not a Panel and `ResultFrame` placings take no style either) and `ranking.css:50-79` (grid columns `2.5rem / 1fr / auto`, no floor token) — the properties can go on the surrounding `Panel` (`style` passes through, `Panel.tsx:92`) but not on the list in `FinalPlacement`; the CSS that reads them has to be rewritten against `.sk-rank-body` / `.sk-rank-figure`, and the final list's floor needs a wrapper element.
7. A name is never broken and ends in "..." after 10 characters where the column is narrow (owner rules of 2026-12-06 and 2026-12-14, kit K177): `white-space: nowrap`, `min-width: min(var(--name-floor), var(--name-room))`, `text-overflow: ellipsis` — `results.css:96-102`, `widePanels.css:196-204, :216-223`, `game/narrowNames.test.ts:21-29` — kit `css/ranking.css:69-73` (`overflow-wrap: anywhere`: the name breaks inside a word) — the visible behaviour of a long name changes (broken instead of moved whole or ellipsised) unless the project overrides `.sk-rank-body`; no prop switches it.
8. Group dividers hidden from a screen reader ("a group label is not a row of its own"): `aria-hidden="true"` on the label, text "Still in", "In the final", "Out of the match" with a top rule for the out group — `RankRow.tsx:156-170`, `Standings.tsx:94-100`, `FinalPlacement.tsx:128-131` — kit `Ranking.tsx:131-139` (`li.sk-rank-divider`, read as a list item; no prop to hide it) and `ranking.css:107-116` (no rule line) — a screen reader announces the label as an extra list item and the list count grows by one; the rule line above "Out of the match" is lost unless re-added by CSS. Visible words are the same.
9. A named tab stop that is the list itself: the scrolling element is the `ol` named "Standings rows" (and `ol` "Prizes"), a tab stop with `tabindex="0"` and class `sk-scroll-box`, so a region role does not take its items out of the list — `Standings.tsx:87-93`, `Playback.tsx:112-119`, `components/scrollRegions.test.tsx:55-62, :110-118` (expects `getByRole('list', { name })` to be the test-id element with `tabindex` 0) — kit `Ranking.tsx:228, :250-254, :161` (tab stop on a `div` named by `label`, a second `ol aria-label` inside it) and `Panel.tsx:105-111` (body is a `div`, no `as`) — two elements carry the same name and the tab stop is no longer the list; the tests and `e2e` selectors `.rank-list, .sk-scroll-box` (`e2e/acceptance/noScroll.ts:24`) are rewritten.
10. A panel that must never scroll and is no tab stop (owner decision of 2026-12-07; `PatternsPanel`, the status): "never scrolls, so a named region and no tab stop" — `components/PatternsPanel.tsx:15-16`, `components/scrollRegions.test.tsx:79-86` (the test forces boxes to scroll with `boxesScroll`) — kit `Panel.tsx:85, :105-111` (the body is always a `ScrollBox` with `useScrollTabStop`; no `scroll={false}`) and `css/panel.css:81-84` — where the slot is too low the patterns would scroll and take a Tab stop, which the owner ruled out; the kit has no way to say "this body never scrolls".
11. Accessible name different from the heading: `aria-label="Round recap"` while the `h3` is the card's title ("Top of the round" and so on), with `aria-live="polite"` — `game/Interlude.tsx:88, :92, :127, :134` — kit `Panel.tsx:50, :97` (`aria-label` is omitted from the props; a titled panel is named by its heading) — the section's name changes from "Round recap" to the card title and changes with every card; `getByRole('region', { name: 'Round recap' })` style queries fail.
12. The panel's own root as the tab stop and carrier of an id: `section[data-testid="owner-status-<id>"]` with `ref={stop}`, `aria-label="<id> status"` — `components/OwnerStatusPanel.tsx:72-82`, `scrollRegions.test.tsx:88-104` (`tabindex` 0 on that element) — kit `Panel.tsx:85, :105-111` (the stop is the body, not the section; `label` is only the body's name when there is a title) — the focus ring and the test id land on different elements.
13. Season colours on the podium steps: step 1 autumn, 2 winter, 3 spring, text `--sk-color-on-season`, season rings on the marks — `components/podium.css:37-53, :128-133` — kit `Podium.tsx:22-28` (no tone per step) and `css/podium.css:142-161` (neutral surface, medal-token top border) — Bingo keeps about 27 lines of podium CSS and overrides the kit's steps through `[data-sk-place]`; the list's "podium.css whole" is wrong. Fixed heights 9 / 7.5 / 6.5 rem (:37-51) become the kit's `4 / 3 / 2.4 rem` times `--fit` (kit `podium.css:36-40`) unless `--sk-podium-base` is set.
14. The viewer's cheer animation cannot be switched off or marked as motion: `sk-podium-cheer`, 0.7 s on the viewer's figure — Bingo marks every moving part with `data-sk-motion` for the played match (`RankRow.tsx:105`, `game/CurrentBall.tsx:173`, `game/PatternWon.tsx:61`, test `game/motionMarks.test.tsx`) — kit `css/podium.css:104-106` (no mark, no prop) — a new animation Bingo's captures cannot see; reduced motion is handled by the kit's `motion.css`, the mark is not.
15. Leaderboard table in its present form: name link in the row header (`th scope="row"` > `a`), a "figures under the name" line on a narrow board with the three number columns hidden by view — `league/LeaderboardPage.tsx:191-199`, `league/league.css:67-110`, `e2e/acceptance/leagueScreens.spec.ts:32` (`[data-testid^="league-row-"] th a`) — kit `Ranking.tsx:196-201, :210-218` (the place is the `th scope="row"`, everything else a `td`; `columns` is static, no per-column hide, no second line under a cell) — the name link moves from `th` to `td`; the phone form needs `renderCells` to branch on the view and the hidden columns to be dropped by the project.

## Left alone / noticed

- Checked and left out (list): `game/WatchCards.tsx` 160, `game/watch.css` 209, `game/arenaTogo.css` 42, `components/PlayerPills.tsx` 41,
  `components/playerPills.css` 60. All TRUE; none uses a block. `PlayerPills` list is already a named tab stop
  (`scrollRegions.test.tsx:65-77`).
- Visible words: `Panel`, `Ranking` and `Podium` print no words of their own (`Panel.tsx:14-15`, `Ranking.tsx:18`, `Podium.tsx:13`). A swap
  changes a word only at the place number ("#4", need 3). A panel title becomes the kit's small muted capital caption
  (`panel.css:62-74`): `PatternsPanel` and `Standings` already use `sk-caption`; `AwaySummary`'s `h2` (:112) and `PrizeList`'s plain `h3`
  (`Playback.tsx:110`) change their look, not their words.
- Row density: Bingo's rows are 1.5 rem with a 0.25 rem gap (`results.css:45-67`), a zebra background (:69-71) and 24 px league rows
  (`league.css:50-58`). The kit's row is at least `--sk-list-row-height` (2.25 rem; `ranking.css:50-60`), has no zebra and a 2.5 rem
  place column. Fewer rows fit in a short column; `useScreens().standingsRows` (20) and the 3-row floor stay as numbers. The token can
  be set per screen.
- Own row: Bingo sets `--sk-own-shadow` (`results.css:79`) and a tint image (:78); the kit sets the same variable on `.sk-ranking`
  (`ranking.css:39`). `arenaStatus.css:182-185` turns the bar off in the arena; the kit paints its bar by itself only where no scroll
  box encloses the row (`ranking.css:131-133`), so a Ranking on a plain page would show a bar Bingo's rows have not had there.
- Place numbers: `Standings.tsx:67` computes `rank` as `indexOf + 1` of the server's order; `PlayerView` has no server place and equal
  scores get different numbers. `Ranking` needs `place` per row (the kit says "never ranks"); Bingo would pass its own index, which keeps
  today's text but is not a server place.
- `Ranking` inside `ResultFrame` must use `scroll={false}` (`Ranking.tsx:15-17`); `ResultFrame` already scrolls and holds the own row.
  The list's "kit's `useLeastRows` selector default `[data-sk-row]`" then counts Ranking rows; Bingo's `GroupLabel` has
  `data-sk-row="head"` today (`RankRow.tsx:166`) and would no longer.
- `Panel tone` only recolours the border (`panel.css:36-50`); Bingo's panels are bare and frameless (`frameless.css:1-15`), so a tone
  would show nothing. No Bingo panel needs one; the owner's season frame is an `effect-line` left border (`matchSide.css:73`), not a panel.
- AwaySummary: on the wide screens the whole section scrolls, head included (`wideBase.css:45-50`); with `Panel`, Dismiss in `foot`
  would be held, in `aside` it stays where it is.
- `components/Podium.tsx` has an `href` prop no caller uses (`InterludeCards.tsx:69-75`); `data-sk-volatile` is not used by any row,
  podium or panel (only `admin/AdminOverview.tsx:101` and `game/BallMachine.tsx:201`); the speed-window marks are on the draw ticker, not on
  these parts.
- The list's part table lacks the e2e files and the bench: 17 e2e files read Bingo's row classes (need 1); `apps/web/src/bench/` mounts none
  of the five parts.
- Phone form of the podium: Bingo uses `:root[data-sk-view='phone']` (`podium.css:76`), the kit a 24 rem container (`podium.css:109`);
  `form="rows"` can follow the view.
- Standings in the quick test (`Playback.tsx:71`, other page) share `Standings.tsx`; swapping it changes that page too.
