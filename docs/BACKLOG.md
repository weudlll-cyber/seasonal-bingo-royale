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
- Larger tap targets for names on the phone (owner decision of 2026-12-22): the name buttons and links of the standings and
  result rows are 24 px high; not a fault for this release, nothing built.

### Findings of the fit and the played match

- Parts without a stop point (K171; docs/concepts/arena-look.md "Where a part stops shrinking or growing"): the watched
  card's cut name, the final list, the two season badges.
- Sweep of 2026-12-23, master aa6efd8, kit v0.67.0 (run 51306416945; none at the owner's windows; the 24 px controls and
  `signJumps` are gone). Kit findings, nothing built around them:
  - "content under the sign": `svg.season-shape` (an absolute badge inside the scrolled cell) of watched cards: website-spectator-4
    (1920x950 32 px, 1280x720 32 px, 320x568, 899x600, 1599x950 32 px), the interlude spectators (1920x950 32 px).
  - "the sign's words outside their strip": the standings list in the interlude and console screens (1920x950 32 px,
    website-console-round 1024x600); kit v0.67.1 (K220) redraws the sign.
  - axe "text covered": the pinned own row over `standing-bot-18` / `-13` (standalone-console-round, 1920x950 32 px, 1024x600).
- Sweep of 2026-12-24, master b3ff498, kit v0.67.4 (run 51493970237): kit findings, nothing built around them: "too few in
  sight" (the pinned own row over the list) on website-console-round, website-results-divider-player and website-player-royale
  at 1280x720, 1024x600, 1278x629 (16 px); axe "text covered" by the pinned own row and a "small control" 356x39 on the pair
  final-row-5 / final-own-pin (the same player twice, the pin standing over its row): both gone on kit v0.67.5 in a local sweep
  of website-results-divider-player at 1920x950 32 px (master f2c8038). Still there on v0.67.5: "clipped fitted root" on the
  own status name's K177 ellipsis (screen website-results-divider-player, 1920x950 32 px, master f2c8038): the kit's
  `clippedFits` does not accept an ellipsis at the root's edge; the owner decides: kit change or a wrapped name.
- Kit v0.67.5 fade (K245/K246), seen at the final check: phone standings 390x844 the pinned own row's second line almost faded
  out; result as player 1280x630 a blank band above the pinned own row. The owner decides if it stays.
- NEW findings of a played match are the owner's to decide, each time anew; findings taken while rows move are shown to the
  owner, never dropped by a rule (2026-12-14).

### Findings of the audit of 2026-12-23 (open ones)

- Accepted: Semgrep `spawn-shell-true` in `e2e/previewStart.mjs` and `previewGame.mjs` (developer tools, fixed commands, Windows
  needs the shell for pnpm); `quicktest.ts:52` (a development route); `accountText.ts:34` (the server's own limits);
  `presetFields.ts:65` (paths from constants); `ops/examples/nginx.conf:32` and `ops/lib/config.sh:53` (examples).

### Audit of 2026-12-25 (block plan)

Report: branch `audit/simpler-2026-12-25`, commit `2e421e33`, `docs/audit/SIMPLER-2026-12-25.md` (348 findings in 967 files; the
ledger and the readers' notes beside it). Fixed by `fix/audit-1225-small`: 09-11, 02-20, 02-04, 01-14, 02-05, 02-28, 03-03,
03-25, 01-21 (a and b), 04-09; 14-06 in part (the installer names `ops\kit\pull-backups.ps1`; `ops/pull-backups.sh` stays,
docs/spec/09 names it). Not done: 03-13 (the feed is plain http to `http://site:3800/...`, which `guardedFetch` with
`allowedHosts` refuses; it needs the kit's `localOrigins` for that one origin). What is left, per theme (no ids fixed above):

- copies-of-code (59 open): 01-01, 01-03, 01-05, 01-09, 01-17, 02-12, 02-14, 02-16, 03-06, 03-07, 03-14, 03-23, 03-29,
  04-01, 04-02, 04-03, 04-05, 04-06, 05-01, 05-10, 05-11, 05-12, 06-02, 06-10, 07-02, 07-09, 07-11, 07-13, 09-22, 09-23,
  10-05, 10-11, 10-19, 12-02, 12-07, 12-08, 12-09, 12-14, 13-05, 13-06, 13-07, 14-03, 14-14, 14-15, 16-01, 15-09, 11-10,
  06-09, 07-08, 08-12, 10-09, 16-02, 12-01, 13-08, 01-16, 03-05, 03-09, 05-04, 15-05.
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
  Waiting for the owner: 01-05 (workflow change, goes with the config/ops theme (not reached)); 02-16 (the two copies differ
  (3000 ms vs 0 for noAutoMark); unifying would change the auto-mark delay); 07-09 (the wording of the two lists would
  change); 14-15 (workflow change, goes with the config/ops theme (not reached)).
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
  the wire contract); 10-09 (not reached: medium; the router's route table); 10-11 (not reached: medium; a session type in
  contracts); 16-01 (not reached: medium; the shared vocabulary of two leaf packages); 16-02 (not reached: medium; the event
  union and its two folds); 01-09 (not reached: medium; one transaction helper for nine server files, integration-tested
  only); 12-01 (not reached: large; two acceptance harnesses (e2e)); 13-08 (not reached: large; three e2e drivers); 01-16
  (not reached: not taken in this pass (settings store, integration-tested only)); 01-17 (not reached: not taken in this
  pass (auth, integration-tested only)); 02-12 (not reached: not taken in this pass (eight route copies, integration-tested
  only)); 02-14 (not reached: not taken in this pass (dev ruleset builders)); 03-05 (not reached: not taken in this pass
  (socket watch state)); 03-07 (not reached: not taken in this pass (view ranking, integration-tested)); 03-09 (not reached:
  not taken in this pass (name and figure queries, integration-tested)); 03-14 (not reached: not taken in this pass
  (scheduler SQL, integration-tested)); 03-23 (not reached: not taken in this pass (socket limiters)); 03-29 (not reached:
  not taken in this pass (SQL string and its code twin)); 05-04 (not reached: not taken in this pass); 06-02 (not reached:
  not taken in this pass (web api)); 06-10 (not reached: not taken in this pass (season names in components)); 09-22 (not
  reached: not taken in this pass (host console window rule)); 10-19 (not reached: not taken in this pass (PlayerView copies
  in web)); 15-05 (not reached: not taken in this pass (application flow)); 04-01 (not reached: integration-test helper
  copies; each change needs its own CI cycle); 04-02 (not reached: medium; the create body in 27 integration test files);
  04-03 (not reached: integration-test helper copies; each change needs its own CI cycle); 04-05 (not reached:
  integration-test helper copies; each change needs its own CI cycle); 04-06 (not reached: integration-test helper copies;
  each change needs its own CI cycle); 05-01 (not reached: integration-test helper copies; each change needs its own CI
  cycle); 05-10 (not reached: integration-test helper copies; each change needs its own CI cycle); 05-11 (not reached:
  integration-test helper copies; each change needs its own CI cycle); 05-12 (not reached: integration-test helper copies;
  each change needs its own CI cycle); 12-02 (not reached: e2e acceptance helpers; specs run only in CI); 12-07 (not
  reached: medium; e2e acceptance helpers); 12-08 (not reached: e2e acceptance lists; specs run only in CI); 12-09 (not
  reached: e2e specs; run only in CI); 12-14 (not reached: e2e acceptance fold; specs run only in CI); 13-05 (not reached:
  medium; e2e CSRF helper copies); 13-06 (not reached: e2e helper copies; specs run only in CI); 13-07 (not reached: medium;
  e2e website stack helpers); 14-03 (not reached: load scripts (.mjs); not run tonight).
- dead-code (15): 01-15, 01-22, 01-27, 02-09, 02-22, 06-04, 08-06, 08-08, 11-02, 15-03, 16-04, 16-06, 17-02, 17-07, 17-17.
- docs-stale (27): 01-07, 01-08, 02-21, 04-11, 11-03, 11-04, 11-05, 11-06, 11-07, 11-08, 11-09, 11-13, 11-14, 11-15, 11-16,
  11-17, 11-18, 11-19, 11-20, 11-21, 11-22, 11-23, 11-25, 11-26, 12-16, 12-17, 14-06 (the old script).
- duplicate-structure (20 open): 01-02, 01-16, 01-24, 03-05, 03-09, 05-04, 06-09, 07-08, 08-12, 09-14, 09-17, 10-09, 10-15,
  11-10, 12-01, 13-08, 14-11, 15-05, 15-09, 16-02.
  Fixed on `chore/night-1226-copies`: 17-04 (`CutRule` is defined once (royale/cut.ts); the ruleset types use it and the
  `RulesetCutRule` alias is gone).
  Waiting for the owner: 01-16 (not reached tonight); 01-24 (workflow change, goes with the config/ops theme (not reached));
  03-05 (not reached tonight); 03-09 (not reached tonight); 05-04 (not reached tonight); 06-09 (not reached tonight); 07-08
  (not reached tonight); 08-12 (not reached tonight); 09-17 (the short and the long wording would change); 10-09 (not
  reached tonight); 11-10 (not reached tonight); 12-01 (not reached tonight); 13-08 (not reached tonight); 14-11 (workflow
  change, goes with the config/ops theme (not reached)); 15-05 (not reached tonight); 15-09 (not reached tonight); 16-02
  (not reached tonight).
  Left: 01-02 (command guard, not to be touched tonight); 09-14 (CSS/layout, waits for the kit rebuild); 10-15 (CSS/layout,
  waits for the kit rebuild).
- game-does-kit-work (2): 09-10, 10-16.
- magic-numbers (23): 01-12, 01-18, 01-23, 02-26, 03-15, 04-10, 05-17, 06-03, 06-11, 07-18, 08-07, 11-01, 12-04, 13-09, 13-10,
  13-13, 14-09, 15-01, 15-10, 16-11, 16-12, 16-17, 17-12.
- other (9): 02-25, 03-08, 03-24, 03-27, 03-28, 08-15, 12-15, 13-04, 17-15.
- security (8): 02-23, 02-24, 03-13, 11-24, 13-15, 14-13, 15-14, 17-19.
- special-cases (32): 01-04, 02-13, 02-17, 02-18, 02-30, 03-12, 03-16, 03-18, 03-19, 03-30, 05-06, 05-07, 05-09, 05-15, 07-07,
  07-17, 07-19, 08-11, 09-12, 09-13, 10-14, 12-10, 13-12, 14-05, 14-07, 15-06, 16-05, 16-08, 16-18, 17-06, 17-10, 17-13.
- stale-comment (32): 01-20, 02-07, 02-15, 02-31, 03-11, 04-08, 05-13, 05-14, 06-08, 07-15, 08-14, 09-16, 09-18, 09-19, 10-08,
  12-13, 12-18, 13-11, 14-02, 14-04, 14-12, 15-02, 15-04, 15-12, 16-03, 16-07, 16-13, 16-14, 16-15, 17-05, 17-11, 17-16.
- test-weight (19): 03-20, 03-22, 05-16, 06-01, 06-12, 07-14, 08-16, 08-17, 09-20, 09-21, 10-12, 10-13, 13-14, 15-07, 16-16,
  16-21, 17-08, 17-09, 17-14.
- two-mechanisms (28): 01-06, 01-10, 01-11, 01-13, 01-26, 02-06, 02-10, 02-27, 02-32, 03-02, 03-04, 03-10, 03-17, 05-03, 05-05,
  07-12, 08-10, 08-18, 09-15, 09-24, 10-04, 10-07, 12-06, 14-01, 15-08, 15-11, 15-13, 16-09.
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
