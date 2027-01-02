# Backlog

The authoritative list of what is open. `OPEN.md` is the short page over it. Closed items are removed here in the commit
that closes them; their history is in git.

## Part one — open

### Implementation

- Work packages (docs/spec/15-implementation-plan.md): WP-01 to WP-08 done; WP-09 to WP-15 and WP-27 at first-draft depth,
  their remainders below; WP-16 to WP-26 and WP-28 to WP-30 not started.
- Load (spec 12 §5): all targets met on the rehearsal machine; still open: measure on the VPS (`sudo sbr loadcheck`), the
  400-player headroom check, the 5 × 40 scenario.
- WP-09: e-mail verification flow (tokens), player 2FA, session list and revoke (`/me/sessions`), the bundled breached-password
  list; the flag `SBR_FEATURE_EMAIL_VERIFICATION` stays off until its flow exists.
- WP-10, WP-11, WP-12, WP-13, WP-14, WP-15: the remainders listed in spec 15 (read-model tables, zod message schemas for the
  sockets, per-player rooms, batched `standings.delta`, socket and IP caps, guest watching from the shell, the lobby window of
  10 minutes, `presence.ping`, league corrections and profiles, the match board).
- WP-27: whether the building fallback goes (v1.0.0 is published); the one-time bootstrap token and `/admin/setup`; sending
  e-mail with stored SMTP settings; staging beside prod on one server.
- Configured but not used (kept): `lobby.maxPlayers`, `lobby.openMsRealtime`, `lobby.startRule`, `lobby.lateJoin`, the match
  status `scheduled`. Values not in the admin area yet: docs/concepts/admin-area.md §8 (z).
- GITHUB-PROTECTION (needs the owner): protect the release tags `v*` and require the CI checks on `master` in Settings →
  Rules → Rulesets.
- Kit: the `StartCard`, `GameBar` and focus mode (design questions), dropping the older backup format and the stand-in
  `ops/lib/db-roles.sql`, the security scan blocking before the first production (K113), a fixed seed for the browser journeys
  through real matches (K125; needs the owner's word).
- "Verify this match" recomputed in the player's own browser: later.
- Published migrations are never edited, not even a comment: the migrator records a checksum of the file's text and refuses a
  changed one (`db/migrator.ts:66-68`). Commit e7a3bd2 (2026-12-23) changed the `Spec:` comment line of
  `0027_test_rounds.sql`, which v1.2.0 had already published; a database that applied 0027 from v1.2.0 failed the check at the
  next upgrade (seen on the preview databases `sbr_preview` and `sbr_preview2`). The file is back to its v1.2.0 text (`git diff
v1.2.0 -- <file>` is empty; of the other 26 published files none differs). A stale reference in a published migration stays
  as it is.

### Findings of the fit and the played match

- Parts without a stop point (K171; docs/concepts/arena-look.md "Where a part stops shrinking or growing"): the watched
  card's cut name, the final list, the two season badges.
- Open kit finding, seen on kit v0.67.5 (sweep of 2026-12-24, master f2c8038): "clipped fitted root" on the own status
  name's K177 ellipsis (screen website-results-divider-player, 1920x950 32 px): the kit's `clippedFits` does not accept an
  ellipsis at the root's edge; the owner decides: kit change or a wrapped name. The "More below" sign, the pinned own row
  and the fade of the older findings are gone with kit v0.68.0 (the own row sticks in the list's box).
- Kit finding KF-28 (seen on kit v0.68.0 round 5: a one-device-pixel dark line from the list box's foot shadow under the
  held own row's plate, final result as player at 1280x630@1.5) is closed in the kit v0.69.0 (K304: `clip-path: inset(0)`
  on the box's `::after`). Bingo took it with the re-pin and worked nothing around it; the final result is re-taken in the
  played match on the branch of the re-pin (ADOPT-v0.69.0 "A list's foot shadow stays inside its box").
- NEW findings of a played match are the owner's to decide, each time anew; findings taken while rows move are shown to the
  owner, never dropped by a rule (2026-12-14).
- Played match 52636262492 on PR #150 (kit v0.68.0, head 2584dc4), owner check of 2026-12-30: 58 findings count as NEW
  against the copy of 2026-12-28 07:05. Their pictures (each opened at full size) and a list with selector, screen, size,
  mode and game-screen column are in `C:\Users\weudl\sbr-review\played-0.68.0-new\` (outside the repository). 37 are on
  another page (26 result, 11 pause); 21 are on the game screen (the arena during play, phases qualification, elimination,
  final): the standings list's scrollbar at 24 and 32 px text (6) and a standings link 24 px high in the viewer's own row or
  a watcher's row (15, 1024x600 to 1366x768). Owner decision of 2026-12-30: #150 is merged (merge commit 19a7c58, v0.68.0 adopted on master). They are not
  from the re-pin: the kit's diff from the previous pin d1d590c to the tag is docs only (DELIVERY.md, TAGS.md). The link
  rows are kit probe `denseEnough` (kit `src/testing/probeTargets.ts:34-49`): a 24 px dense-list link passes only 4 px
  clear of every control seen at the same time, and the held own row stands flush against the row it hides (the pictures);
  the old copy has the same finding (2 in phase final at 1280x630 as player), so the count moves with the draw. Not
  isolated: the standings scrollbar at 24 and 32 px (Standings.tsx:87-93, the kit's ScrollBox).
- The result list's selector changed from `div.sk-scroll-box.final-list` to `div.sk-result-places.sk-scroll-box` (23 NEW
  rows, 24 old ones; the host at 1920x1080 is gone): the game's own commit 83cb6b2 (2026-12-28 11:38, after the copy
  was taken) made FinalPlacement the kit's `ResultFrame` (kit `src/react/ResultFrame.tsx:131`). Not a kit rename.
- Sweep run 52653966593 (fd7a950) failed once, re-run 52658093232 passed: "standalone-interlude-player 1920x950 32px
  light: small control [standing-dev-host] a "dev-host" {row 15} 125x39" (`e2e/acceptance/fitAudit.spec.ts:493`). Same rule as
  above (kit `probeTargets.ts` `denseEnough`, the dev-host row held in the interlude's list `InterludeCards.tsx:78,99`).
  Not proven: the run kept no picture of it and it did not recur.
- Browsers run 52665109656 (d4895c0) failed once on webkit-mobile, re-run 52669008198 passed: `e2e/hostNav.spec.ts:130`, the
  arena was not there within the default 5 s after the same window signed in as player-1 and went to the match; the trace
  shows the arena 5.3 s after the navigation (third `/state` fetch 5.2 s after the first two), and the same spec waits 20 s
  after the same step at lines 55, 60 and 72. The line now waits 20 s too. Why the first view took 5 s on mobile WebKit
  (the socket's upgrade ran 10.8 s) is not found in the trace.
- The 58 NEW findings of that match against master's nightly Played match (run 52671475313, 2026-12-30, head 47a1f47, the
  merge of #149; master has none of 83cb6b2 and the later web commits of #150 and an older kit pin, so the difference holds
  those too; list `NEW-vs-master.txt` beside the pictures): 104 NEW, 936 GONE, 96 STAYED over game screen / pause / other
  page (NEW 42 / 19 / 43, GONE 844 / 41 / 51, STAYED 38 / 20 / 38). Master's run holds 1032 findings, #150's 200.
- The 6 standings scrollbars (NEW findings 13, 28, 29, 54, 55, 57), looked at on Bingo's own preview stand from 2584dc4 (read
  only; database `sbr_preview_2584`, matches aborted), each at its window, text size (the browser's own font setting, as
  the played match sets it) and phase, with the list in view (`<n>-standings-in-view.png`): none shows a scrollbar on the
  list. At 24 and 32 px text, and at 360x800 at 16 px, the screen is the kit's phone view and the list is no scroll box
  there (kit `css/scroll-box.css:176-185`: `overflow: visible !important` for a list in `.sk-docked-main`); the page's
  own scrollbar is at the window's edge. The probe reads `overflow-y: auto` on the list (kit `playProbe.ts:38-51`), so the
  list was a scroll box at that moment of the played match (draw 3 in picture 28), a state I could not bring about
  on the stand (per-frame polling from navigation on, three windows). Cause not proven; the rule that decides is the
  kit's, `Standings.tsx:87-93` only names the list.
- The own-row link findings (15) and the Sweep failure 52653966593: kit `probeTargets.ts:34-49` `denseEnough` judges the
  held own row's link against `seenBox` of the row it hides (`probeBase.ts:230-233`: the box met with its scrolling and
  clipping ancestors, nothing drawn over it is taken away), so the two boxes overlap and the 4 px rule fails; the covered
  row is not judged itself (`partlySeen`, `probeTargets.ts:70-80`). The covered row's visible part is still a live target:
  at 1279x663 24 px, own row top 482.0, a hit-test gives the covered row 1.0 px above the edge and the own row 0.25 px
  above it and below, a sliver of 3.7 px of the covered link is hit as the covered row. The kit closed it in v0.69.0 (K318, the probe's reach: a neighbour row's box loses the part the held plate
  covers); the drafted finding was never sent and Bingo worked nothing around it.
- The 3 standings scrollbars that are NEW against master (of the six looked at above) are not reproduced; the nightly
  master run shows whether they recur (owner decision of 2026-12-30).
- Open, for the next round (owner decision of 2026-12-30): the pause screen at 1024x600 as player: the left column is too long,
  the page scrolls and text is cut at the foot (picture `m101_pause_player_1024x600-1-5_scrollbar_the-page-has-a-scrollbar_3.jpg`
  in `sbr-review\played-0.68.0-new`, "the page has a scrollbar").
- On master since 2026-12-30 (owner decisions of 2026-12-30; each merge commit's CI on master read): kit v0.68.0 adopted, PR
  #150, merge commit 19a7c58; migration 0027 restored to its v1.2.0 text, PR #155, merge commit 7cae039 (published migrations
  are never edited, see Implementation); the night chain of 2026-12-29, PR #153, merge commit 5f13d8c; the night chain of
  2026-12-30 (which holds all of #153), PR #154, merge commit 23a0b34. The branches `chore/kit-0.68.0`, `chore/night-1229`
  and `chore/night-1230` are deleted on origin. The "Fixed on `chore/night-…`" paragraphs below name the branch each
  change was made on; all of them are in master.
- On master since 2026-12-31 (owner decisions of 2026-12-31): kit v0.69.0 adopted, PR #157, merge commit a618abe (pinned to
  the tag's commit 527299a); the security updates (ws 8.23.4, minimatch 11.0.28, testcontainers 12.2.4), PR #158, merge commit
  74a53ef (Dependabot alert #1 closed). The branches `fix/security-1231` and `chore/kit-0.69.0` are deleted on origin. The
  "Fixed on `chore/kit-0.69.0`" paragraphs below name the branch each change was made on; all of them are in master.

### The screen bench (night of 2027-01-01)

- Proof on GitHub (the `bench` jobs of `browsers.yml`, `e2e/benchProof.spec.ts`, `e2e/benchProve.ts`). Screens: waiting room, cancelled page, arena,
  spectator, between two rounds, final result (one `MatchBody` with six names, `apps/web/src/bench/mounts.tsx`). Run on this PC
  on 2027-01-01 (bench-night-0101): waiting room and cancelled page byte-equal in both windows; arena and spectator equal at
  412x915@2.625 and 1555 px apart at 1279x663@1.5 (the emblem, kit finding above); between two rounds was 212,551 px apart at
  1279x663@1.5 while the recap's cards turned by a timer (`game/Interlude.tsx`, `useCardSequence`): the recording now carries the
  card on show (`state.recapCard`, `bench/shown.ts`) and the bench rests on it with no timer (`bench/restingCard.ts`); the live
  page's timer is as it was. Owner decision of 2027-01-01, built in step A (2027-01-02): under reduced motion the recap carousel
  does not turn by itself; Previous and Next page it (`useCardSequence`, test `game/interlude.test.tsx`).
- Host console (four screens, `HostConsoleBody`): recordings from GitHub bench run 53072826775; byte-equal in both windows.
- Vitest start limit on this PC: 25 to 34 s a file to start, 1 of 9 files failed to start under load on 2027-01-01. Decision of
  2027-01-01 (planner): isolate stays on in the web project.
- Pages other than the match's and the host's console: the lobby and the start page are split (a loading half and a
  drawing half, `LobbyBody`, `StartMatchBody`, with a recording and a proof each, 2027-01-01). Account, admin, leaderboard
  and profile still read their data inside the screen (`useAdminLoad`, `api` calls): a recording of them needs the same split.
  Next, by the owner's decision of 2027-01-01: the leaderboard and the profile (the proof seeds league rows), then account and admin.
- Bench runs of 2027-01-01 (head 248dc8a, runs 53134517683 and 53135615786): lobby, start page, waiting room, cancelled page,
  between two rounds (each recap card now has its longest time in the proof, `e2e/benchProof.spec.ts`) and final result are
  byte-equal in both windows; arena and spectator are again 1555 px apart at 1279x663@1.5 only, all in the emblem's box
  (32,15)-(78,55): the kit finding above, not worked around. The baseline of master (run 53140075116) and of this branch (run 53141532428) differ only by the lobby's and the start page's new pictures (16 px and 32 px, 80 of 96 pictures equal).
- The owner view on GitHub (`what=heavy`, run 53136494116, head 248dc8a) reports findings on the final-result screen in every
  scenario (15 classic, 21 classic-timed, 114 royale-timed, 116 royale-watched, 186 royale): the docked main scrolls at 1024x600,
  1366x768 and 1280x630 with the 150 px bar ("Whole match log", "Verify this match" and the back link clipped). Not caused by
  the day's changes. Owner decision of 2027-01-01: the final-result page at the owner's windows (1280x630@1.5 and the like) is
  fixed with step A, when the result page moves to the kit blocks (`docs/STEP-A-INVENTORY.md`).
- Step A (kit v0.70.0, branch `chore/step-a`): heavy run 53168122783 (head e07c4c8) shows the final result with the docked main
  at rest (root = main = 417/417 at 1280x630 with the 150 px bar, 387/387 at 1024x600) and no clipped "Whole match log" or
  "Verify this match"; master scrolled 4 to 77 px there. What still scrolls is the prizes box, which keeps three rows in sight
  and scrolls in its own box (`RESULT_PRIZES`, `WideArena.tsx`): the valve that keeps the page's foot in reach, declared in
  `e2e/acceptance/noScroll.ts` (`RANKED_LISTS`).
- Step A, 3c: bench run 53170893173 (head 04ccd2d) on kit v0.70.0: lobby, waiting room, between two rounds, final result, start
  page and cancelled page byte-equal; arena and spectator 1555 px apart at 1279x663@1.5, all in the emblem's box (32,15)-(78,55).
  The v0.70.0 `captureStill` (`src/testing/captureStill.ts:23-39`, `capture.ts:203-207`) does not close it: kit finding, not
  worked around. The baseline's own still check trips on the same emblem ("it changes by itself and does not come to rest",
  16 px, runs 53161541608, 53163543232, 53208888384: a restart passes).
- Step A, the Sweep of 2027-01-01 (runs 53181234655 and 53185937939, master's last one 53077524156 was green) and what was done:
  - Fixed, Bingo's own: the ranked lists had lost `sk-dense-list` in the conversion, so every name link or button was a small
    control (about 100 findings): back on `PlayerRanking` (1a99302). The arena and the host console scrolled at 1024x600 in the
    website's window (spectator-4, interlude-console) and the recap's Previous/Next were clipped on the "cut" and "top" cards
    (heavy run 53172820079): the kit's row adds 0.25 rem above and below that does not follow the fit, so at the fit's floor a column
    of eight rows was 18 px too high (bench, interlude at 1024x320: wide grid 380.5 px, master 362.4 px; now 350.5 px; arena floor
    435 px, master 417 px, now 405 px): a wide screen's row is as high as its token alone (cdb718d, `wideBase.css`). The host's
    prizes row ran 29 px out of its column at 1279x663 (the play column is a grid with a `min-width: 0` panel and did not count the
    prize list's 18 units, like the columns of 588e818): `.wide-col.host-play` joined the one rule (d2a93e1, `wideColumns.css`).
  - Kit findings, sent to the kit by the planner, nothing worked around: the headless Panel is 66 px against the probe's 77
    (`probeBlocks.ts:35`, `css/panel.css:95`; the "Latest in the match" panel has a label and no head); the compact recap's ranking
    row is 31 px against the kit's least 36 (`widePanels.css:171-173`, kit `css/ranking.css:57`); the kit's Podium rows form has
    no season colours (`podium.css:118-119`) and wraps a long name where master ended it with an ellipsis (`podium.css:91-96`); the
    emblem (above).
  - What stays Bingo's: the leaderboard table (B15), `OwnerStatusPanel`, `useRankMoves`, the slide and glow CSS.
- Step A, the clean-up of 2027-01-02 (draft PR #162; details and numbers: `docs/STEP-A-INVENTORY.md` "The heavy findings of step A"):
  - Kit v0.70.1 only adds `Panel` options (`look`, `band`, `wash`); none of the four kit findings changes; the pin stays v0.70.0.
  - Fixed, Bingo's own: the one new ellipsis line of royale-watched (round2-between, 1920x950, own row "Preview_Member (you)"): a
    wide row took the kit's 12 px column gap and a 2.5 em place track where master had 6.4 px and 2.4 em (`wideBase.css`).
  - Not a fault of a part: the classic 1024x600 floor (final-result, round1-between, round2-running), royale-timed "cut"/"top"
    Previous/Next and the climber scene. Columns are as high as master's (bench, same recordings); at the floor the room is
    290.6 px for columns of 288.0 to 290.4 px, so the kit's fit falls either side from run to run, on master too. Open question in OPEN.md.
  - Fixed, Bingo's own: the fit audit's "names cut" of the spectator's standings at 1280x720 and a 20 px root font (CI, PR #162):
    the name button's fixed 24 px line lay inside its text's 26 px box; now the line is the touch target or 1.25 em, whichever is taller
    (`playerRanking.css`).
  - The owner view prints the boxes, the fit's widths and the kit's last reading behind every window with a finding
    (`e2e/ownerViewTrace.ts`).

### Left over from the kit v0.69.0 adoption (night of 2026-12-30/31)

The owner accepted the look of the base blocks on 2026-12-31 (red error lines with "Try again", the question in the test-round
confirm, the kit's "Loading...", the kit banner). A block swap never changes a visible word: Bingo's button words stay (the test
rounds' "Delete", "Yes, delete" and "Keep" are unchanged).

- The kit banner has no gap to the line under it (host error page, picture pair `host-maintenance-banner` in
  `sbr-review\kit-0.69.0-blocks`). Cosmetic, not on the game screen; fixed with the next rework.
- The lobby shows "not reachable" and "Loading..." at once (`apps/web/src/game/Lobby.tsx:122`). It was there before; it is the
  block 4 left-over.
- `ops/.env.dev.example:11` still names 5391 in a comment. The command guard keeps Claude out of `.env` files, so it is
  recorded and not changed.
- Kit findings of the night, which go to the kit through the planner (Bingo works nothing around them): `Confirm` takes no
  input (`Confirm.tsx:25-31`); `useAction` and `sentenceOf` cannot take Bingo's wording; the kit's messages and banner carry no
  `data-testid`; `capture` resamples the brand emblem differently by take order (live first: 1555 px differ, wide window only). The tag's
  K332 (images decoded before the picture) does not close it: on kit 527299a the arena's bench proof (`e2e/benchProof.spec.ts`, bench
  taken first) fails at 1279x663@1.5 with the same 1555 px in the emblem's box (max channel difference 33), twice in two runs; the
  other window and the final result at both windows are byte-identical. Measured on 2027-01-01 (case a): the emblem's box
  (32, 14.86, 46.59 x 41.48 css px), natural size (420 x 374), drawn size (69.89 x 62.23 device px), scale and frame box are equal in
  both arenas, no transform anywhere; only the resampled pixels differ, so it is the kit's capture (`testing/captureStill.js:28-39`
  waits for `decode()`, not for the raster at device scale). Nothing in Bingo's mount differs. The spec stays as it is (it is run by hand with `SBR_BENCH=1`, not in CI);
  pictures in `sbr-review\kit-0.69.0-blocks\bench-tag` and `bench-tag-2`.
- Kit finding 2 (a game's wording in `LoadState` and `useAction`; planned for kit v0.70.0): until then the kit's "Loading…" stands
  where Bingo said "Loading the Overview…", "Loading the match…", "Checking the match…", "Loading the board…" and "Loading the
  profile…" (`AdminOverview.tsx:89`, `Lobby.tsx:122`, `MatchScreen.tsx:28`, `MatchBody.tsx:78`, `HostConsole.tsx:67`,
  `VerifyMatch.tsx:57`, `LeaderboardPage.tsx:100`, `ProfilePage.tsx:57`), and the kit's own sentence stands where `Simulation.tsx`
  said "Unknown error" (`Simulation.tsx:85`). The owner accepted both on 2026-12-31 until v0.70.0; the old sentences return then.
- Kit v0.69.0 tag (commit `527299a`, 2026-12-31): the confirm's `keepLabel` (K333) is not needed: the only confirm that Bingo
  has on the kit's block (`AdminTestRounds.tsx`) says "Keep", the kit's default word, as master did; the other own confirm
  (`AccountPage.tsx`, "Keep my account") stays an own form because it takes a password, not for the word. `sk-gate` (K329, K330):
  Bingo does not run it. `data-sk-fit-pending` (K331): nothing to change. Capture (K332): the bench proof ran again on the tag.
- Places the base blocks do not cover yet: `testMatchSetup.ts:145-172` (block 1), the AccountPage `DeleteForm` password
  (block 2), the host-too-few, start-maintenance and test-match-maintenance hints, `DemoMatchChoice.tsx:48` and
  `OwnerCard.tsx:82` (block 3).

### Findings of the audit of 2026-12-23 (open ones)

- Accepted: Semgrep `spawn-shell-true` in `e2e/previewStart.mjs` and `previewGame.mjs` (developer tools, fixed commands, Windows
  needs the shell for pnpm); `quicktest.ts:52` (a development route); `accountText.ts:34` (the server's own limits);
  `presetFields.ts:65` (paths from constants); `ops/examples/nginx.conf:32` and `ops/lib/config.sh:53` (examples).

### Audit of 2026-12-25 (block plan)

Report: branch `audit/simpler-2026-12-25`, commit `2e421e33`, `docs/audit/SIMPLER-2026-12-25.md` (348 findings in 967 files; the
ledger and the readers' notes beside it). Fixed by `fix/audit-1225-small`: 09-11, 02-20, 02-04, 01-14, 02-05, 02-28, 03-03,
03-25, 01-21 (a and b), 04-09; 14-06 in part (the installer names `ops\kit\pull-backups.ps1`; `ops/pull-backups.sh` stays,
docs/spec/09 names it). What is left, per theme (no ids fixed above; ids fixed since are named under their theme):

- copies-of-code (33 open): 01-01, 01-03, 01-05, 03-06, 03-23, 06-02, 06-10, 07-02, 07-11, 07-13, 09-22, 09-23, 10-05, 10-11, 10-19, 12-07, 12-14, 13-06, 13-07, 14-14, 14-15, 16-01, 15-09, 11-10, 06-09, 07-08, 08-12, 10-09, 16-02, 12-01, 13-08, 03-05, 05-04.
  Fixed on `chore/night-1229`: 01-09 (one `withTransaction(pool, run)` in db/pool.ts for the account changes, the audit
  entry, the settings store, the two account functions, the website sign-in, the migrator and the league corrections; a
  refusal before any write now ends with COMMIT, which changes nothing; `appendBatch` keeps its own BEGIN and COMMIT
  because it counts them as round trips) 01-16 (`change` and `create` write through one `writeVersion` (version, pointer
  and audit entry); `change` still seeds a missing document in a transaction of its own first, because putting the seed
  inside its transaction would change what a failed change leaves behind) 01-17 (the lookup by display-name key is
  `accountIdByName`, which takes the pool or a transaction's client; `freeName` in the website sign-in uses it; the
  development account lookup and the reset command already did, and the recovery-code join is a join, not a copy) 02-12
  (`matchIdOf(request, reply, pool)` in routeAccess.ts is the one "find the match by its code as this caller may see it,
  else 404" for the state, summary, join, away-summary and host routes; the marks route answers 400, the admin abort
  asks for test matches too and the time-travel route leaves the argument out on purpose, so those three stay) 02-14 (in
  part: `shortRoyale` in dev/fastRulesets.ts is the one "default royale, one round a stage, a final that ends at the
  first row" with its stage check, for the fast profile and the demo match; the two demo creators differ in creator,
  join arguments and options, and the dev code's use of the route helpers stays: moving the route registration is not a
  copy merge) 03-07 (`cutFactsOf` and `buildWatchView` use `rankedIn(state)`: the cut facts no longer rebuild the
  ranking, and the followed player is looked up in the ranked list instead of a second filter over the players still in;
  names are unique in a match, so the same player is found) 03-09 (in part: the figure seed's website subject is one SQL
  fragment for the account columns and for the match's figures; the three queries (names, steps, figures) select
  different rows (all entries; active accounts with steps; accounts or bots), so one query would change what each
  returns and they stay) 03-14 (`PgScheduler.claim(where, limit, params)` is the one lease statement for the loop's due
  rows and the development time travel's next row; the lease length, columns and order are written once. `runNextFor`
  stays in the class: it is called by the dev clock and the time-travel route, and moving it is not a copy merge) 03-29
  (the manual-tap key is `markKey(player, card, cell)` of @sbr/application in the recap's `noteTap`, in the test helper
  and for the query result: the query returns the three columns and the key is built in code, not formatted in SQL; the
  columns are smallint, so the numbers format as before) 15-05: the status steps (running, finished, aborted) go through
  one setStatus in flowCore.ts (store row, then cached record); the startsAt and settings changes keep their own patch.
  04-01: one drawOnce(engine, id) in test/playToEnd.ts (a draw and the close of its speed window) serves playToEnd,
  liveSteps, matchPersistence, seedAtRest and tapBatch; firstRound, realtime and twoMatches act between the draw and the
  close and keep their own steps. 05-01: the same drawOnce as 04-01 (seedAtRest, tapBatch); twoMatches keeps its own
  step, it reads the round between the draw and the close. 04-03: one cookieOf in test/session.ts (name ending in
  sbr_session, `name=value`, null if none) is used by session.ts, websiteHelpers (re-exported), security and twoFactor;
  the auth and passwordReset tests keep a cookieOf that answers a string, their call sites need no null. 05-10: the same
  cookieOf as 04-03 replaces the hand-made cookie reads in session.ts, security (two) and twoFactor; socketLimits builds
  a cookie from a token it already holds and stays. 05-12: classicBody(title, maxPlayers, extra) in test/session.ts
  builds the host-draw classic match body for seedAtRest (two), tapBatch, socketKit.createMatch and testRounds; the
  royale bodies differ in their presets and stay. 12-09: registerTestPlayer, deleteTestPlayer, testEmail and
  TEST_PASSWORD in e2e/realGame.ts serve adminAccounts and adminLeague; account.spec signs in through the page's own
  cookie and shares only the password. 14-03: loadId, removeLoadAccounts, sleep and runMain in load/common.mjs serve
  asyncJump, drawLatency, spectatorStream (and drawRun's wait); the screen-protocol socket client in drawRun and
  spectatorStream stays two copies (one client would change the measures); loadcheck.mjs keeps its own tail (it prints
  through the operator's own output).
  Fixed on `chore/night-1226-copies`: 01-19 (one `hexKey()` for the seed key, the recovery key and the development seed; the
  sync token keeps its stricter lower-case rule); 08-13 (one `RoundPause` type in liveTypes.ts, used by the match summary,
  the interlude and the playback); 10-10 (the demo match choice uses the router's `navigate`); 07-16 (the lobby's Watch link
  uses `hrefOf` like My matches); 17-03 (one `seasonBit` mapping in effectState.ts for the mark resolver and the scoring
  fold; the all-seasons mask is derived, not 15); 16-20 (the nested season ternary is gone (`markSeasonActivated`); the
  `applyEffect` lines of `onSeasonComplete` are left); 05-02 (one `failure()` in admin/failure.ts for the eleven admin
  screens; the host and game screens that read the reason too are left); 02-29 (one UUID pattern in db/uuid.ts for the
  leaderboard route and the projections SQL (z.uuid() is stricter than the pattern, so it stays out)); 02-11 (in part: the
  abort reason body and the draw interval field are defined once in matchInput.ts (host and admin routes import them); the
  other bodies the finding names are not byte-identical and stay); 02-08 (one comment field and one `commentOrNull` in
  admin/comment.ts for the switches, flat-settings and preset routes); 16-19 (`activeAccountIds` is used by flow.ts and
  awaySummary.ts too (exported from the domain); the two inline filters in evolveLifecycle.ts map over players and stay);
  16-10 (`documentOver` (config/settingsDocument.ts) is the one "stored document over the defaults" for the League, Screens
  and Technical settings; the silent fall back to the defaults is kept as it was (a change of it would be a behaviour
  change)); 05-08 (one `backHere` builds the `next` value for the sign-in link and the re-sign after an idle session); 10-17
  (one `openDrawn` list of the open, drawn cells feeds `autoMarkMissed` and `nextAutoMark`; `AutoMarkInput` is `TapInput`
  without the index); 04-04 (`sessionHash` lives in test/session.ts beside `Client`; both realtime tests import it
  (integration tests: CI)); 09-09 (in part: the host's minutes check reads its range (1 to 1440 minutes) from
  `ASYNC_DRAW_INTERVAL_MS`; the text "then 0.3 seconds" in TimingFields.tsx is visible text and stays (needs the owner's
  eye), the unit helper is not reached); 17-18 (the two test rulesets share `sharedRules()`; the `BUILTIN_CATALOGUE` alias
  is gone (both tests import `BUILTIN_PRIZE_CATALOGUE_ORDER`); all 187 domain tests pass); 12-03 (in part:
  `testPageScreens.spec` imports `tapCurrent` from `screenPlay` instead of its character-for-character copy; the
  `shoot`/`shot` helpers and size lists stay (they differ in folder and naming; not reached)).
  Fixed on `chore/night-1230`: 04-02 (`hostBody(gameType, title, maxPlayers, extra)` and `classicBody(title, maxPlayers,
extra)` in test/session.ts build the body of a match the host draws by hand (`classicBody` adds the full-card prize); 25
  create bodies in 18 integration tests and `socketKit.createMatch` take them, the engine's create input too (accountFeed,
  roundRecap); the bodies that draw automatically (asyncMatch, myMatches, twoMatches, startPresets, seenLive, adminPresets,
  matchPersistence's first match) differ in what they send and keep their own; tapBatch and testRounds are the same
  `classicBody` call on `chore/night-1229` (05-12) and are left to it); 12-02 (`snapshot` in e2e/acceptance/snapshot.ts reads
  the union of what `liveSnap` and `snapshot` read, in one in-page call; `liveSnap.ts` is gone; `checkPlayer` moved to
  checks.ts; `recap` compares only id and points as before; only the Browsers, Sweep and Played match runs can show it);
  12-08 (e2e/acceptance/screens.ts holds the guest and host page lists, the admin sections with their screen name, `visit` and
  `openAdmin`; `fitAudit.spec` and `compareScreens.spec` walk them; the profile page stays in the fit audit alone);
  04-05 (`makeAccount(h, { name, email?, password?, roles?, verified? })` and `TEST_PASSWORD` in test/harness.ts register an
  account the harness deletes in `stopHarness`; adminAccounts, adminLeague, deployment, leaderboard, passwordReset,
  pauseEnd, socketLimits and twoFactor take it, their own `made` lists and delete loops are gone; auth, authzMatrix
  and testRounds keep theirs (they read the registration result or are changed on `chore/night-1229`));
  13-05 (`signedPost(request, path, data, { base?, origin?, waitOn429? })` in e2e/signedPost.ts: the CSRF token waited for, the
  "from this site" header, the development-tools rule for a new match, the wait on 429 when asked; `realGame.post`,
  `webPost`, `apiPost`, ownerViewDrive's and reviewFixtures' `write` and chatEmbed.spec (now `webPost`) and realGame.spec's
  second mark use it; kept: `previewClient` (node `fetch` with its own cookie jar, not an API request context),
  testRoundsPreview.spec `write` and leaderboard.spec/websiteStack `delete` calls (DELETE, not POST), account.spec (an empty token
  when there is none) and passwordReset.spec (no "from this site" header) differ in what they send, websiteIdle.spec reads
  the session for its own checks;
  only the Browsers, Sweep and Played match runs can show it); 13-07 in part (`webStop` in e2e/acceptance/websiteSweep.ts, the
  checked abort of an open match, replaces the copies in playColumns.spec and speedWindowBar.spec, which did not check the
  answer; the standalone `stopMatch` stays in realGame.ts, it reads the other base; the draw loops stay: playColumns.spec
  tries 60 times and ends at the round's end, speedWindowBar.spec 40 times and throws, reviewFixtures `drawOnce` tries once
  and answers whether it drew, ownerViewDrive and previewClient wait on 429 as the server says, realGame `drawNext` presses
  the console's button; they differ in what they do on a refusal); 13-06 in part (`tickerItems(page)`, `atFont(page, px)`, `MISSED_DELAY_MS` and
  `NO_BONUS_TEXT` in e2e/realGame.ts replace the ticker count written in 14 places, the root-font code in chatEmbed.spec,
  playerFit.spec and seasonIcons.spec, the delay constant in manual.spec and newRun.spec and the bonus line in checks.ts,
  missedNumbers.spec and newRun.spec; kept: `PHONE` in playerFit.spec (another shape than the kit's: a name and a `size`),
  `drawOwnerNumber` and `drawAndMarkOne` and `snapshot` and `cardState` (each reads or taps another thing), and the `lines()`
  counter and the text-node finders, which run inside `page.evaluate` and cannot import a helper); 12-07 in part (checked
  2026-12-30: the website-mode helpers of fitAudit.spec differ in what they do from the standalone ones: `webMatch` creates the
  match under the website's base with `autoMarkAfter` and a game-type-specific body, `hostMatch` takes its choices as
  parameters of the standalone game; `webFillAndStart` fills the
  bots through the API because the production client has no bot field, `fillAndStart` types them; `webLobby` and
  `lobbyScreens` look at other screens; so they stay; `newContext` and `bothListed` were already shared, `webStop` is shared
  since 13-07, and `drawAndTap(host, player, times)` now replaces the two copies of the three draws with a tap); 05-11 (`clientFor(app, cookie)` and `Client.delete` in test/session.ts; `signIn` uses it; security.integration
  (two sites) and twoFactor.integration (its `Seat`, `inject` and ~20 calls) take it; leaderboard's `clientOf` builds its
  session from the database and security's base-path test uses another URL prefix, so both stay); 04-06 (`urlOf(app)` and `connectTo(url, { cookie, origin, path }, more)` in test/socketKit.ts: the game
  namespace of a listening app and one websocket to it, no reconnection unless `more` says so; socketKit's own `open`,
  realtime (second server), realtimeSession (reconnects, delay 50 ms), accountFeed (reconnects, own path and origin) and
  deployment (handshake with a path and a 3 s timeout) take it; each keeps what it passes that differs: origin, path,
  reconnection and timeout).
  Waiting for the owner: 01-05 (workflow change, goes with the config/ops theme (not reached)); 14-15 (workflow change,
  goes with the config/ops theme (not reached)).
  Decided 2026-12-26, kept as it is (left the list): 02-16 (the two copies differ (3000 ms vs 0 for noAutoMark); unifying
  would change the auto-mark delay); 07-09 (the wording of the two lists would change).
  Left: 01-01 (command guard, not to be touched tonight); 01-03 (command guard, not to be touched tonight); 07-13
  (CSS/layout, waits for the kit rebuild); 10-05 (CSS/layout, waits for the kit rebuild); 03-06 (checked: the three keyed
  queues are also read for settling and clean-up (liveSteps.ts:75-90, liveViews.ts:130-133), so one shared queue is a medium
  change; not reached); 14-14 (not reached: e2e stack file; the stand-in's cookie value cannot be compared with the id
  without a CI run); 15-09 (left: the classic defaults are configuration (`packages/contracts/src/config/defaults/`),
  changed only when the owner asks; a test pins the two documents); 11-10 (left: the arena-look.md stop-point rows and
  BACKLOG line 34 disagree on whether the final list has a stop point; only the CSS settles it (layout, not touched)); 06-09
  (not reached: medium; merges two render forms of OwnerStatusPanel, which changes JSX markup (needs pictures)); 07-08 (not
  reached: medium; changes the JSX of the interlude (needs pictures)); 07-02 (not reached: the notice's JSX would change
  (needs pictures)); 07-11 (not reached: the ball label's JSX would change (needs pictures)); 09-23 (not reached: the host's
  website box is JSX in two components (needs pictures)); 08-12 (not reached: medium; moves the match summary type across
  the wire contract); 10-09 (decided 2026-12-29: first measured whether the route encoding causes a visible fault today; only then is it called a fault; the router's route table. Measured
  2026-12-30: it causes none. `hrefOf` writes `code` (shell/router.ts:139, :141, :143) and `periodId` (:147) unencoded and
  `parseRoute` decodes only the name (:112-117), but no value that exists needs encoding: a match code is six characters of
  `ABCDEFGHJKMNPQRSTUVWXYZ23456789` from the one generator (server match/runtime.ts:33, :87), a period id is a uuid
  (migration 0009_leaderboards.sql:35; the page takes it from the board list, league/LeaderboardPage.tsx:72-78, and the
  route answers only a uuid, http/routes/leaderboards.ts:76), and the player name, the only free text (`^[\p{L}\p{N}_.-]{3,24}$`,
  server auth/displayName.ts:17), is encoded on the way out and decoded on the way in (:149, :114). Every link is built by
  `hrefOf`; the lobby joins by a code taken from the list (game/Lobby.tsx:91-94). So no picture was needed. The asymmetry is
  latent: it matters only if a value with such a character is ever introduced); 10-11 (decided 2026-12-29: first measured whether a null display name occurs today. Measured 2026-12-30: it does not, for any
  account. `Session.displayName` is `string | null` (auth/sessions.ts:55); the query gives null only for a session without an
  account, a guest's (:160, created at http/routes/auth.ts:120), and a suspended or deleted account counts as signed out
  (:175). Every writer of `display_name` keeps it within 3 to 24 characters (migration 0002_accounts.sql:16): register
  (auth/accounts.ts:37, pattern auth.ts:81), the website sign-in and its renames (auth/websiteAccounts.ts:73, :93; the kit's
  `gameName` never answers fewer than 3 characters), the CLI (cli.ts:75-98), the dev accounts (devSignIn.ts:30-37). The session
  answer sends `account: null` for a guest (auth.ts:203-205), so the client's `account.displayName: string`
  (web shell/session.tsx:54-58) is never null and no screen shows a null name: no picture was needed. What stays is the
  question whether the session type moves to contracts, for the owner); 16-01 (decided 2026-12-29: stays on the list as a design question; the shared vocabulary of two leaf packages); 16-02 (decided 2026-12-29: stays on the list as a design question; the event
  union and its two folds); 12-01 (not reached: large; two acceptance harnesses (e2e)); 13-08 (not reached: large; three e2e drivers); 01-16
  (not reached: not taken in this pass (settings store, integration-tested only)); 03-05 (not reached: not taken in this pass
  (socket watch state)); 03-23 (not reached: not taken in this pass (socket limiters)); 05-04 (not reached: not taken in this pass); 06-02 (not reached:
  not taken in this pass (web api)); 06-10 (not reached: not taken in this pass (season names in components)); 09-22 (not
  reached: not taken in this pass (host console window rule)); 10-19 (not reached: not taken in this pass (PlayerView copies
  in web)); 12-07 (in part, see the paragraph "Fixed on
  `chore/night-1230`"); 12-14 (checked 2026-12-30, kept on purpose: `checkCuts` in e2e/acceptance/cuts.ts:37-43,47-67 replays the server's events as the independent check of what the client's fold (apps/web/src/playbackScoring.ts:49-97) shows for a cut; taking the fold would make the check test the code against itself, and the fold works on player views with marks, not on bare points); 13-06 (in part, see the paragraph "Fixed on `chore/night-1230`"); 13-07 (in part, see the paragraph
  "Fixed on `chore/night-1230`"; the draw loops stay).
- dead-code (6 open): 01-22, 01-27, 06-04, 08-06, 08-08, 16-04.
  Fixed on `chore/night-1229`: 17-07 (`@sbr/ui` is a CSS-only package: its `PACKAGE_NAME` stub, the smoke test, its
  tsconfig, the `.` export and the typecheck script are gone; Vitest still lists it as a project without tests).
  Fixed on `chore/night-1226-dead-code`: 02-09 (`allowed` in admin.ts is gone; the routes call `requirePermission`
  directly); 02-22 (the dangling comment in profiles.ts is deleted); 16-06 (`DecideCtx` and the third parameter of `decide`
  are gone (the clock was never read); spec 02 §5.1 says so); 15-03 (`buildAwaySummary` and its barrel export are gone; the
  tests call `summaryBetween` with a small replay helper); 17-02 (the mark resolver calls `jackpotValue` instead of its own
  copy of the sum); 17-17 (the royale property test uses `accountIdArb`; `gameTypeArb` and `roundIndexArb` are in use, so
  nothing else was unused).
  Decided 2026-12-26, kept as it is (left the list): 01-15 (whether his install is updated past D12; removing it ends the
  one-time raise (a History entry the owner may still expect)); 11-02 (the traced season sources and the logo are the
  owner's assets).
  Decided 2026-12-26, still open: 01-22 (ruleset/pipeline: a workflow change, only safe once no branch rule requires the
  nightly job name); 06-04 (kit step: read-only watched cards would lose the pointer cursor).
  Decided 2026-12-29: 01-27 (left until a migration is due anyway; removing the seeded rows needs one); 16-04 (left; before it is taken up, the exact value that changes is shown first; it drops four schema fields and the
  spec text of §8 (r); stored rulesets and integration tests would need a CI run first. Shown 2026-12-30, checked at today's code:
  the four fields are still read nowhere outside tests, while `lobby.minPlayers` (match/startRules.ts:124) and
  `lobby.openMsAsync` (match/create.ts:130, startRules.ts:84) are read and stay. Every ruleset the game ships (classicRealtime,
  classicSeasonsRealtime, royaleRealtime, royaleAsync) changes in its `lobby` as: `maxPlayers: 200` -> gone; `startRule: 'either'`
  -> gone; `lateJoin: false` -> gone; `openMsRealtime: 600000` (10 min) -> gone; `minPlayers: 2` and `openMsAsync: 86400000`
  stay. Where, from -> to: contracts/config/ruleset.ts:182-188, the schema keeps `minPlayers` and `openMsAsync` and loses
  `maxPlayers`, `openMsRealtime`, `startRule` and `lateJoin` with the comment on :186-187; config/defaults/common.ts:37-41,
  `DEFAULT_LOBBY_SHAPE` goes from `{ minPlayers, maxPlayers, startRule, lateJoin }` to `{ minPlayers }` (and its comment on
  :39-40); defaults/royaleShared.ts:23, classicRealtime.ts:38 and classicSeasonsRealtime.ts:40, `openMsRealtime: 10 * 60_000` ->
  gone (royaleRealtime.ts:34 and royaleAsync.ts:35 take `ROYALE_LOBBY`); config/presetFields.ts:10-11, the comment on the four
  values -> gone; config/presetCatalogue.ts:9, the pointer to §8 (r) -> gone; tests: presetFields.test.ts:50-56 (the list of
  four unread paths) and :99 (`presetPathName('lobby.maxPlayers')` is null) -> go, ruleset.test.ts:47 (`lateJoin` is
  false in every default) -> goes; apps/server/test/adminPresets.integration.test.ts:96 and :121 stay as they are (an unknown
  path is still absent and still answers 400). Spec and concept text: docs/spec/README.md:117 (D53 says `lobby.lateJoin` stays in
  the schema so stored rulesets parse) -> says only that nobody joins a running match; docs/spec/01-game-design.md:260, the
  words "(`either` is not offered yet.)" -> gone, and :258, the 10-minute realtime lobby stays as a number only in the spec
  (the realtime lobby has no end, the row already says so); :257 and :259 stay (the match's own `maxPlayers` is a different
  field, and late join stays "None"); docs/concepts/admin-area.md:132 (§8 (r)) -> gone, with docs/concepts/admin-values.md:49
  (the paragraph "Values configured but never read") and the table rows :219-222, :224, :226 and :228; BACKLOG.md:21 (the line
  "Configured but not used (kept)") -> only the match status `scheduled` stays. What does not change: no match, preset or
  setting that exists today (stored matches keep the keys in their frozen ruleset, `match/records.ts:63-64` does not parse it;
  `RulesetSchema` is not strict, so a stored preset with the keys still parses and the keys drop on the next parse), and no
  value any screen shows).
  Left: 08-06 (CSS/layout, waits for the kit rebuild); 08-08 (CSS/layout, waits for the kit rebuild).
- docs-stale (1 open): 14-06. Fixed on `chore/night-1226-docs`: 01-07 (CONTRIBUTING.md points to the kit's
  HANDBOOK and docs/HOW-TO-CHECK.md, says what a pull request runs (changed specs in Chromium; three browsers
  nightly) and names the Node version as `.nvmrc` pins it); 01-08 (the README status paragraph is one line with links
  to TAGS, DECISIONS and OPEN; no dated list); 02-21 (in part: `db/pool.ts` no longer names `./roles` (the file
  `appRole.ts` does not use the pool); the migrations stay as they are (checksum rule); the note on TRUNCATE is not
  reached); 11-05 (in part: NIGHT-RUN.md uses `reports/logs/` and points to the HANDBOOK instead of CLAUDE.md
  "Testing"; shrinking the page or dropping it is the owner's call); 11-06 (in part: OPEN.md carries no master hash
  and no state date; the hold rule stays in OPEN.md, DECISIONS.md and BACKLOG.md until the owner says where it
  lives); 11-15 (in part: the sentence about an admin area "with a later version" is gone from operator-guide.md; the
  legacy upgrade paths and the version text stay (the owner's call)); 12-16 (in part: the pointers into CLAUDE.md in
  spec 12, the D70 row and fitFixPlay.spec now name the kit's HANDBOOK; spec 10's two empty-shell folders
  (`apps/admin`, `apps/embed-loader`) are gone from the tree (spec text changed: please read); the port statements
  and the `Test a match` wording stay (owner)).
  Fixed on `chore/kit-0.69.0`: 11-04 (docs/MORNING.md deleted; no rule in force was in it); 11-08 (prod-readiness.md deleted; the HSTS and cookie rules are in spec 03 (table row HSTS, section 3 session lengths)); 11-03 (GO-LIVE.md: the dated notes (the 2026-12-01 move results, the 2026-12-07 and 2026-12-08 master notes, the reboot log) are removed; owner decisions stay; TAGS.md owns the release facts); 11-18 (spec 02: Built or Not built per section; the unbuilt stack and contexts are listed in section 10); 11-19 (spec 03: Built or Not built per section; roles, permissions, chat, uploads, JWT, SSRF and the status table now match the code); 11-20 (spec 04 lists the tables the migrations create; the planned ones are in section 7; one statement on the DB roles); 11-21 (spec 05 lists the API once, as built (admin routes, error codes, /me/export, /matches/:code/website); the planned routes are in section 6); 11-22 (spec 06 describes the socket as built (one namespace, the seven intents, the events and own frames, the limits); the plan is in section 9; the dead recovered-connection sentence is gone); 11-23 (spec 07: built and not built separated, admin mapping contradiction settled from the code, security_admin removed, the embedding, webhooks and public API sections are one not-built list); 11-25 (spec 08: the CI jobs that exist, the real ports, the real variables; staging, observability and the planned jobs are in section 9); 04-11 (no contradiction: 3900 is the pnpm dev server (env.ts:48, vite.config.ts:24, HOW-TO-CHECK.md:7), 3903 the preview's game (package.json:15, e2e/previewGame.mjs); spec 08 section 1.1 says so; no configuration changed); 11-26 (spec 09 describes the install and layout as built (app on 3000 in the container, no admin bundle, release images, create-super), the plans are in section 10); 12-17 (specs 13, 14 and 15 carry a status per threat, phase and work package (built, in part, not built)); 11-16 (spec 01 gives the draw interval as 5.5 s and the card floors as the kit's 14 px text and 44 px target floors (audit 11-16)); 11-17 (spec 01 §13 points to arena-look.md for the arena look instead of repeating it; §12a says what is built (no host_call_ref)); 11-07 (admin-area.md no longer says estimated length (§8 (x)) and says the audit log is stored; §7 and §9 stay, about 100 source headers and published migrations cite them); 11-09 (arena-look.md cut from 770 to about 270 lines, what is true today); 11-13 (fit-audit.md deleted; the sweep how-to is in HOW-TO-CHECK.md (The sweep), what the owner accepted in arena-look.md, the switch and floors in spec 01 section 13; about 40 file headers repointed).
  Fixed on `chore/kit-0.69.0` (owner decision of 2026-12-31): 11-14 (the decisions of 2026-11-20 are in docs/DECISIONS.md, each as the
  fact; the value tables of docs/concepts/admin-values.md are gone and the page points to DECISIONS.md and to the code files that own the
  values; admin-area.md and four contracts file headers point there too).
  Left: 14-06 (left: ops (`ops/install.sh`, `ops/pull-backups.sh`), listed in #146 for review).
- duplicate-structure (19 open): 01-02, 01-16, 01-24, 03-05, 03-09, 05-04, 06-09, 07-08, 08-12, 09-14, 10-09, 10-15,
  11-10, 12-01, 13-08, 14-11, 15-05, 15-09, 16-02.
  Fixed on `chore/night-1226-copies`: 17-04 (`CutRule` is defined once (royale/cut.ts); the ruleset types use it and the
  `RulesetCutRule` alias is gone).
  Waiting for the owner: 01-24 (workflow change, goes with the config/ops theme (not reached));
  03-05 (not reached tonight); 03-09 (not reached tonight); 05-04 (not reached tonight); 06-09 (not reached tonight); 07-08
  (not reached tonight); 08-12 (not reached tonight); 10-09 (not
  reached tonight); 11-10 (not reached tonight); 12-01 (not reached tonight); 13-08 (not reached tonight); 14-11 (workflow
  change, goes with the config/ops theme (not reached)); 15-05 (not reached tonight); 15-09 (not reached tonight); 16-02
  (not reached tonight).
  Decided 2026-12-26, kept as it is (left the list): 09-17 (the short and the long wording would change).
  Left: 01-02 (command guard, not to be touched tonight); 09-14 (CSS/layout, waits for the kit rebuild); 10-15 (CSS/layout,
  waits for the kit rebuild).
- game-does-kit-work (2): 09-10, 10-16.
- magic-numbers (16 open): 01-12, 01-23, 02-26, 05-17, 06-11, 07-18, 08-07, 12-04, 13-09, 13-10, 13-13, 14-09, 15-01, 15-10,
  16-12, 16-17.
  Fixed on `chore/night-1226-magic-numbers`: 01-18 (`freeName` reads `LIMITS.displayName.max` instead of 24; the migration
  (append-only) and the one-by-one suffix queries are left); 06-03 (`toShown` and `fromShown` in presetText.ts carry the
  three-decimal rounding once); 11-01 (`columnOf` in types.ts is the one 15-per-column rule); 04-10 (the step test reads
  `DRAW_ANIMATION_MAX_MS` from contracts; `drawTiming.test.ts` still pins the value 2200 (integration test: CI)); 16-11 (in
  part: the player bounds 2 and 200 are `PLAYERS` in ruleset.ts, read by the three ruleset fields and by `LIMITS.players`;
  the organizer start value 20 stays (not reached)); 17-12 (in part: the two loop caps are named (`MAX_STAGE_STEPS`,
  `MAX_ROUND_DRAWS`) and say why; the loops still end silently and the endRound fallback stays (no test proves it
  unreachable; throwing would change what a broken rule shows)); 03-15 (in part: `DAY_MS` in retention.ts and
  `SNAPSHOTS_KEPT` (passed as a query parameter) in appendBatch.ts; the placeholder `3000` for noAutoMark in pgMatchStore.ts
  is a stored value (left), the socket limits in intents.ts and gateway.ts are not reached).
  Fixed on `chore/night-1230` (part 4): 03-15 (the rest: the per-socket intent limits (10, 4 and 2 a second) are named constants in
  realtime/intents.ts, the 16 KiB frame size and the 20 s ping in realtime/gateway.ts; values equal; the `3000` of
  pgMatchStore.ts is a stored value and stays).
  Left: 05-17 (CSS/layout, waits for the kit rebuild); 07-18 (layout, waits for the kit rebuild); 08-07 (CSS/layout, waits
  for the kit rebuild); 16-17 (left: a change to `generateCard` could change the cards a seed produces, and with it the
  replay of stored matches; needs the owner's word); 16-12 (needs the owner's word: the admin descriptions are visible text
  and would change); 06-11 (not reached: the Test a match form's labels are visible text and JSX (needs pictures)); 15-10
  (not reached: throwing at the loop bound and a discriminated `ScheduledAction` change behaviour of the engine's flow;
  integration-tested only); 01-12 (in part, 2026-12-30: the limits of `RATE_RULES` and the session lengths of `sessions.ts` read
  `TECHNICAL_DEFAULTS`, and `rateLimit.test.ts` builds its table from it, so a default is changed in one place (values
  equal); the windows stay in `RATE_RULES`, the prose numbers in headers and `liveLimits` copying eight fields stay (not
  reached)); 02-26 (needs the owner's word: a configurable limit would change a documented setting); 01-23 (left:
  Dockerfile/ops, listed in #146 for review); 14-09 (left: ops digests, listed in #146 for review); 15-01 (left: rehearsal
  scripts (ops), listed in #146 for review); 12-04 (in part, 2026-12-30: `SHORTEST_TIMED_MS`/`SHORTEST_TIMED_SEC` and `MISSED_DELAY_MS` in e2e/realGame.ts are the contracts' own `shortestDrawIntervalMs` and `DEFAULT_AUTO_MARK_DELAY_MS`; twelve specs and helpers read them (5.5 s and 3 s equal); the livePlayer, play.ts, ownerRules and recap timings stay; CI runs the specs); 13-09 (in part, 2026-12-30: `PREVIEW_ORIGIN` and `GAME_PATH` in e2e/ownPorts.mjs are the one reading of the preview origin and
  the game path; previewClient, ownerViewPages, ownerView.spec, ownerViewDrive and testRoundsPreview use them; the sweep's `BASE`,
  the website stack and the preview config keep their own `/games/bingo` (they run apart from ownPorts); CI runs the specs); 13-10 (in part, 2026-12-30: `CLIENT_URL` of devStack.ts reads the client port from the manifest (`CLIENT_PORT` in ownPorts.mjs) like the other two ports; the preview scripts' database credentials and the 5392 of `load/testDefaults.mjs` stay: plain scripts, not reached; CI runs the specs); 13-13 (not reached: e2e helper;
  specs run only in CI).
- other (4 open): 03-08, 03-24, 03-27, 03-28. 12-15 and 13-04 closed 2026-12-30: each is a note that the known K items are not in its package, no finding.
  Fixed on `chore/night-1226-config-ops`: 02-25 (`recentSecondStep` and its 10-minute constant moved to routeAccess.ts;
  accounts no longer import from the Technical route; the stale comment line in adminTechnical.ts is gone); 17-15 (in part:
  one guard in `speedBonus` (same result for every input); the per-millisecond step table stays (an analytic version risks
  the rounding at step edges; not reached)); 08-15 (in part: the header's Depends-on line names the files labels.ts imports;
  splitting the admin, league and host strings out of the file moves strings across areas and stays (not reached)).
  Left: 03-08 (not reached: medium; moves the view builders between layers (server `view/` and
  `http/routes`)); 03-24 (not reached: medium; SQL ranking of a whole period, checked by integration tests only); 03-27 (not
  reached: needs a migration (no migration tonight) or a documentation-only change); 03-28 (not reached: the counted client
  feeds statements typed as `PoolClient`; integration tests only).
- security (1 open): 11-24 (needs the VPS; left).
  Fixed on `chore/night-1226-security`: 03-13 (the account feed reads through the kit's `guardedFetch`, `localOrigins` = the
  configured feed origin), 14-13 (the test database URL goes to the child in its environment).
  Decided 2026-12-26, kept as it is (left the list): 02-23 (a socket-peer check instead of the X-Forwarded-For rule would change the documented rule
  of spec 05 and 09), 02-24 (audit first would write entries for changes that then fail), 13-15 (a random preview secret
  would break the stand-in started by hand, CONTRIBUTING.md "Look at website mode locally"). 15-14 (closed 2026-12-30: information only, the audit says "nothing needed"; the test scripts run in disposable privileged containers and the production scripts already pass the token in the environment) and 17-19 (closed 2026-12-30: the audit entry is empty, it names no finding) left the list.
- special-cases (19 open): 01-04, 02-17, 02-30, 03-12, 03-16, 03-19, 03-30, 07-07, 07-19,
  09-12, 09-13, 10-14, 12-10, 13-12, 14-05, 14-07, 16-05, 16-08, 17-10.
  Fixed on `chore/night-1230` (part 4): 02-18 (one `websiteMode(env)` in config/env.ts for the nine places that compared
  `SBR_AUTH_MODE` with 'website' or 'local'; the two values of the setting and the `mode` field of the sign-in deps stay).
  Fixed on `chore/kit-0.69.0`: 02-13 (`technical` is required in the session-opening, website sign-in, two-factor and dev sign-in deps; no fallback to `TECHNICAL_DEFAULTS` in `openSession`; the dev quick sign-in now opens sessions with the live Technical lengths, as every other sign-in does).
  Fixed on `chore/owner-rows-1226` (commit 3245b40): 05-06 (one `accountError` mapper for every account page, with the
  sentences for a wrong password or name when deleting and for a second-step code that did not match; one "too many tries"
  sentence ("a few minutes": the rules behind these pages release after 15 or 60 minutes); `deleteError` and the page's own
  `problem` are gone; `GENERIC_ERROR` is exported once).
  Fixed on `chore/night-1226-special-cases`: 15-06 (`runner.touch(matchId)` names the "tell the screens" ping; the three
  identity `update` calls use it); 17-06 (the stagePlan header and comment now say what the code does (same reference;
  `classicEndReason` ends a classic round); the placeholder stage stays); 17-13 (`compare` in finalRanking.ts is three lines
  of rules instead of nested ifs; same order); 03-18 (in part: the two one-line renaming wrappers are gone
  (`LiveReplay.extend` calls `renameEvent` once per event, one `display` function); the literal empty card in clientView.ts
  stays (not reached)); 16-18 (in part: `scheduleNextRound` has its named handler `onScheduleNextRound`;
  `SeasonActivated.season` is `SeasonName`; the command interface stays unexported (knip would flag an export nothing
  imports)); 05-15 (the account actions are objects with an `offered` flag and one `.filter`, no tuples or casts; same
  buttons in the same order); 05-09 (the two length sentences are built directly (`tooShortText`/`tooLongText`), no
  'tooShort' string round trip; the no-limits wording is kept for the server's refusal); 05-07 (`useSend` takes a `check`
  that refuses before sending, so the password mismatch is no thrown Error rewritten at render time; the sentence is the
  same).
  Decided 2026-12-26, still open: 07-07 (kit step; making the two layout rules one may change when the cut notice appears).
  Decided 2026-12-26, kept as it is (left the list): 07-17 (names with those characters would come out differently on the
  result card); 08-11 (the seed check keeps its own design, owner decision of 2026-11-01; the card would look like the
  arena's otherwise).
  Left: 01-04 (the command guard and `.claude/settings.json` are not to be touched tonight); 07-19 (CSS/layout, waits for
  the kit rebuild); 09-12 (CSS/layout, waits for the kit rebuild); 09-13 (CSS/layout, waits for the kit rebuild); 03-12
  (checked: the unknown-kind log (once per kind) is behaviour the operator sees; dropping `known()` removes it; not taken);
  02-17 (not reached: medium; the
  create path and the wire body (`testProfile`/`devTools`) change together); 03-19 (not reached: medium; `buildClientView`
  split, covered by integration tests); 10-14 (not reached: the development page's select and field are JSX (needs
  pictures)); 16-05 (not reached: medium; zod internals in presetFields, a zod upgrade question); 17-10 (in part, 2026-12-30: the
  duplicated ternary is one `marginAfter` in evolveScoring.ts and the comment names `../royale/cut`; the margin stays in player
  state: deriving it in decideRanking would change what old logs replay to; not reached); 16-08 (needs the owner's word: a new
  rule for classic rulesets would change what validates); 02-30 (needs the owner's word: the time-travel permission is a
  rule, not only a clock read); 03-16 (not reached: touches the stored encodings of old rows (needs a migration or a read
  path for both)); 12-10 (not reached: e2e spec, runs only in CI); 13-12 (not reached: e2e spec, runs only in CI); 03-30
  (left: ops (`ops/lib/db-roles.sql`), listed in #146 for review); 14-07 (left: ops (`ops/lib/db-roles.sql`), listed in #146
  for review); 14-05 (left: config file (eslint.config.js), listed in #146 for review).
- stale-comment (8 open): 02-07, 07-15, 08-14, 09-18, 09-19, 12-13, 14-04, 14-12.
  Fixed on `chore/night-1230` (part 4, server headers): 02-07 (in part: the route and dev headers name `./routeAccess` for `requirePermission`, `../sessionStart` for `openSession`, `./matchRouteDeps` for the deps type; matchInput, matchHost and demoMatch list their real users and imports; the 20-name list of `db/pool.ts` and the Depends-on of `app.ts` stay).
  Fixed on `chore/night-1230` (part 4, e2e headers): 12-18 (the Depends-on and Used-by lines of the named acceptance files list the real imports; no `node:*`).
  Fixed on `chore/night-1230` (part 4, test kit): 15-04 (fakes.ts names `runUntil`; recovery.test.ts has no `randomUUID` spy (nothing calls it) and no `afterEach`; its comment says where the fixed id comes from; the second scheduler loop `runToFailure` stays: it must stop at the first failure, which `runUntil` does not do).
  Fixed on `chore/night-1230` (part 4, test names): 04-08 (the audit labels (finding n, audit S2, audit-3 …) are gone from the titles and comments of eleven integration tests; the dates of owner decisions stay).
  Fixed on `chore/night-1230` (part 4, web comments): 06-08 (FinalPlacement, Podium, Playback and OwnerArea say what they
  import and who imports them; the `inPlay` comment is one sentence on `inPlay`); 10-08 (the keyed-screens comment sits on
  `Screen`; the maintenance interval is `maintenancePollMs`; the countdown is the limits'; no router "Used by" list);
  in part: 07-15 (podium.css, WaitingRoom and arena.css: no missing guide, no doubled import; the Registration and MyMatches
  headers not reached); 09-19 (wide.css lists the five sheets; the two comments of wideColumns.css not reached).
  Fixed on `chore/night-1230` (part 4): 02-31 (the kit version pins are gone from the comments); 14-02 (the test server's
  header says the repository root; no kit version in testRoundsPreview; the "Host a match" in startMatch.spec is the
  lobby link's own text, kept); 15-12 (the four contracts-defaults headers are present tense and list their users);
  16-07 (the header of decide.ts says what the file holds; `roundInPlay` is the one "a round is being played" test of four
  handlers); 02-15 (the route header says `SBR_DEV`; the runner trusts the route's 1 to 4 for `ownerCards`, no second clamp; the route's own limits 199, 60 000 and 3 600 000 stay literals: not reached); in part: 13-11 (all four: the
  full-length comment names the task that changes the screens, the worker comment names TIMING, preview.config says both specs, ownPorts lists its users); 12-13
  (the header says the field of ./combos; see Left below).
  Fixed on `chore/night-1226-docs`: 03-11 (the stale first comment above `periodsFor` is gone); 05-13 (the comment sits on
  its own line above the tap it describes); 05-14 (the SettingsValues header names AdminTechnical as its third user); 15-02
  (the ports comment points to `./create lobbyClosesAt`); 16-03 (the two headers no longer name apps/admin); 17-05 (five
  "Used by: future match engine" lines are gone); 16-14 (in part: the headers and comments of the two index files,
  patterns.ts, commands.ts, prizes.ts, ruleset.ts and ruleset.test.ts say what the code is (no work-package or future
  wording; the command comment names `cellMarked`; the header names `scheduleNextRound`); exporting
  `ScheduleNextRound`/`NextRoundScheduled` stays out (knip would flag unused exports)); 16-13 (the three comments name the
  Screens settings `leaderboardAround` and `profileRecentMatches` and `START_COUNTDOWN_MS` instead of stating defaults as
  facts); 17-11 (roundEnd.ts header names its conditions; poolExhausted helper); 17-16 (tickEffects.ts header true; one
  generic decay); 09-16 (the parameter of lateBehindServer and useArrivedAt is windowMs; landingMs is only the imported
  function).
  Left: 12-13 (in part, 2026-12-30: the shadowed parameter and the empty expect are gone; `checkCuts` stays once per player, because each player reads their own view of the log; CI only); 14-04 and 14-12 (ops:
  `ops/.env.dev.example` and the shell library, listed in #146 for review); 02-07 (the lists of `db/pool.ts` and `app.ts`: by hand, medium).
  Left: 07-15 (CSS/layout, waits for the kit rebuild); 08-14 (CSS/layout, waits for the kit rebuild); 09-18 (CSS/layout,
  waits for the kit rebuild); 09-19 (CSS/layout, waits for the kit rebuild).
  Fixed on `chore/kit-0.69.0`: 16-15 (`QuickTestResult` is `MatchView` in 37 files; names only); 01-20 (the development origins are the two on 5390 only; the 5391 admin client does not exist (spec 08 section 9); `ops/.env.dev.example:11` still names it in a comment and is left for the owner: its file cannot be read here).
- test-weight (12 open): 03-20, 03-22, 06-01, 07-14, 08-16, 09-21, 10-12, 10-13, 13-14, 16-16, 16-21, 17-09.
  Fixed on `chore/kit-0.69.0`: 08-17 and 09-20 (one vitest setup file, `apps/web/src/test/setup.ts`, gives every web test the game socket that reaches no server and the clean-up after each test (the `afterEach(cleanup)` and `afterEach(cleanup; vi.unstubAllGlobals)` of 52 more test files are gone: 06-01 and 10-12 in part); the identical copy in 24 test files is gone; the three tests that hear or record events (liveGame, liveFrames, rules) keep their own mock, which takes its place for that file).
  Fixed on `chore/night-1226-tests`: 06-12 (the dev badge test asserts `Bingo · dev` and no longer pins the port; the test
  stays in its file); 15-07 (engine.test and tapRace.test take the next-draw time from `shortestDrawIntervalMs`; timing.test
  and startRules.test pin concrete values on purpose and are left); 17-14 (the oracle comment names tieBreak.ts and says it
  must change with the production chain; the oracle stays); 05-16 (in part: the matchMedia stub and the session fields both
  servers send are written once in websiteSignIn.test.tsx (same 8 tests); `leavePage` stays, it is how jsdom is kept from
  navigating); 17-08 (in part: `replay` and the ticked prize list of the classic test matches live in test/replay.ts, used
  by match.test and match.properties.test (a new file, so builders.ts and drive.ts, changed on other branches, stay
  untouched); the inline list in royale.properties.test.ts and the player-count clamps stay (not reached)).
  Left: 07-14 (in part, 2026-12-30: the host draw switch test moved from results.test.tsx to host/hostDrawControls.test.tsx, same test; the tests that read CSS and source text belong with the layout work that waits for the kit rebuild); 08-16 (tests
  that read CSS text belong with the layout work that waits for the kit rebuild); 09-21 (tests that read CSS text belong
  with the layout work that waits for the kit rebuild); 10-13 (tests that read CSS text belong with the layout work that
  waits for the kit rebuild); 06-01 (in part, 2026-12-30: `settle` and `showIn` live once in test/adminKit.tsx, six admin tests use them; the
  per-file `serve` (its routes) and the step-up responder stay: not reached; the `afterEach` is in the setup file, 2026-12-30); 16-16 (in part, 2026-12-30: the two identical `marked` helpers of card.test.ts are one, and harvest.test.ts reads `CELL_COUNT`; the
  duplicate checks stay: removing one of two copies of a property check would weaken a test that guards a rule (the card and
  the draw)); 17-09 (not reached: medium;
  hand-built state fixtures in the lifecycle tests); 03-20 (not reached: the test-only methods return values the integration
  tests wait on; CI-only); 03-22 (not reached: medium; tests reaching into e2e files); 13-14 (not reached: e2e spec of 557
  lines (K8 own-row-pinned cover in it); layout, not touched); 10-12 (in part, 2026-12-30: `stubMatchMedia` in test/browserStubs.ts
  replaces the identical stub in ten web test files; the variants (matches true, other methods), the `ResizeObserver`
  stub, `serve`, `show` and the posted-body finders stay: not reached); 16-21 (checked 2026-12-30: the harvest test needs a card with the
  Autumn cell at a given place, which the real events cannot give; not reached (casts and seed searches in two domain
  tests)).
- two-mechanisms (14 open): 01-06, 02-32, 03-10, 05-03, 05-05, 07-12, 08-10, 08-18, 09-15,
  09-24, 10-04, 10-07, 12-06, 15-08.
  Fixed on `chore/night-1230` (part 4): 16-09 (`shortestDrawIntervalMs` asks `drawAnimationMs(2 * afterLanding)` for the
  landing instead of solving the rule of `drawTiming.ts` a second time; `ruleset.test.ts` stays). Closed: 15-13 (no longer
  true: `LEAGUE_DEFAULTS` is built from `LEADERBOARD_DEFAULTS`, `league.test.ts` locks the converter to it).
  Fixed on `chore/owner-rows-1226` (commit 144c36d): 01-11 (`sbr admin reset-2fa` calls `resetSecondStep` with no actor and
  the request id `cli`: the admin page's transaction, session end and audit entry; `resetTwoFactor` is gone; the integration
  test runs the CLI and reads the audit entry).
  Fixed on `chore/night-1226-two-mechanisms`: 01-10 (one `revokeAccountSessions` in auth/sessions.ts for the admin action,
  the password reset, the website feed and the CLI reset); 01-13 (register, login and guest are marked by route config like
  the other session starters; the path set is gone); 03-04 (the Origin is checked once, in allowRequest; the unreachable
  second check and its code are gone); 03-17 (the wrong-key message is one constant (`WRONG_SEED_KEY`); the two reads stay,
  one reads the matches column, the other the lobbyOpened event); 15-11 (one map of lanes, each with its queue tail and its
  pending count, created and dropped together); 01-26 (the flag is one object: the check carries its own `set`, the admin
  switch calls it; the global map of forget callbacks and `setMaintenance` are gone, the 2 s is `REFRESH_MS`); 02-10 (the
  host routes validate their body in one place (400 VALIDATION_FAILED after the host check); `sendEngineError` no longer
  owns the ZodError case. The about 30 other literal 400 answers stay: each is an own route with its own order of checks);
  14-01 (in part: the four website specs import `BASE` from `acceptance/websiteSweep`; their hooks stay as written, because
  `websiteStackHooks` makes every member a plain member (websiteIdle needs an admin, websiteLogin an unverified address),
  and the CSRF write in websiteIdle stays with it. CI runs the specs).
  Decided 2026-12-26, still open: 01-06 (ruleset/pipeline: a pipeline change, which scanner runs in which workflow); 05-03
  (kit step: admin pages would reload differently, and the maintenance panel would follow a reload); 05-05 (kit step: the
  two-factor buttons would be disabled while a call runs).
  Decided 2026-12-26, kept as it is (left the list): 02-06 (dropping helmet changes the set of response headers); 02-27
  (dev matches would become test rounds, which testers and the admin Test rounds panel see); 03-02 (taps would learn of a
  revoked session a few seconds later).
  Left: 03-10 (needs a migration (not reached)); 08-10 (CSS and layout); 10-04 (CSS and layout); 12-06 (a layout acceptance
  spec; waits for the kit's sweep); 07-12 (not reached: needs a browser check of the ball's animation); 15-08 (checked: a medium change (the domain would get the prize order through the ruleset it is handed);
  `prizeOrder.test.ts` keeps the two lists equal; not reached); 02-32 (not reached: medium; the summary set is SQL, covered
  by integration tests only (CI), no local run); 09-15 (not reached: medium; merges two hooks that decide when a ball
  animates, needs a browser check); 09-24 (not reached: medium; the Test-a-match page would build its body from the start
  form's values, which changes that page's markup (needs pictures)); 10-07 (checked: the `dev` prop is how the shell tests
  switch dev on and off; one flag for both needs the tests rebuilt around a mocked module; not reached); 08-18 (checked: the
  field belongs to `MatchView`, which the simulation also reads and the fixtures of five web tests fill; removing the
  live copy needs its own view type; not reached).
- For the kit (14): 01-25, 03-21, 03-26, 04-07, 07-10, 08-09, 10-06, 10-18, 12-05, 12-12, 13-16, 14-08, 14-10, and the note
  "Known K10 confirmed (Bingo side)" of part 05 (it carries no number).
- Live server runs v1.2.0 with the route-file gap (11-24, forged tester headers). Closed by the next regular release plus sbr
  route; must be done before go-live.
- Password check (01-25, ten-entry list in password.ts:26): owner decided a real breached-password list, built in the shared
  account module for all games (block plan step 5).
- K1-K10 and every layout finding stay with the kit steps of the Umbau-Plan.

### Needed from the website repository

Delivered by the website (PR #42, 2026-11-04): the authorize endpoint, the nginx include and Caddy routes mount, the login
returning to `next`, the account-changes feed, the install record. Still open there: the link to
`https://<site domain>/games/bingo/` on the games page, the open-rounds widget reading docs/OPEN-ROUNDS.md, and its "Open" and
"Play" links of a "Coming soon" card that show "Page not found" (reported 2026-12-05; testers open the game address directly).

Later: sounds (D56); an embeddable call view at a predictable URL per call (spec 01 §12a, 07 §6a). Optional inputs: app icon
(PNG 512×512) and sounds (assets/README.md).

## Part two — closed

In git history: `git log --follow docs/BACKLOG.md`.
