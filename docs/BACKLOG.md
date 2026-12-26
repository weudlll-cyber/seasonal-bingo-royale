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

- copies-of-code (63): 01-01, 01-03, 01-05, 01-09, 01-17, 01-19, 02-08, 02-11, 02-12, 02-14, 02-16, 02-29, 03-06, 03-07, 03-14,
  03-23, 03-29, 04-01, 04-02, 04-03, 04-04, 04-05, 04-06, 05-01, 05-02, 05-08, 05-10, 05-11, 05-12, 06-02, 06-10, 07-02, 07-09,
  07-11, 07-13, 07-16, 08-13, 09-09, 09-22, 09-23, 10-05, 10-10, 10-11, 10-17, 10-19, 12-02, 12-03, 12-07, 12-08, 12-09, 12-14,
  13-05, 13-06, 13-07, 14-03, 14-14, 14-15, 16-01, 16-10, 16-19, 16-20, 17-03, 17-18.
- dead-code (15): 01-15, 01-22, 01-27, 02-09, 02-22, 06-04, 08-06, 08-08, 11-02, 15-03, 16-04, 16-06, 17-02, 17-07, 17-17.
- docs-stale (20 open): 04-11, 11-03, 11-04, 11-07, 11-08, 11-09, 11-13, 11-14, 11-16, 11-17, 11-18, 11-19, 11-20, 11-21,
  11-22, 11-23, 11-25, 11-26, 12-17, 14-06.
  Fixed on `chore/night-1226-docs`: 01-07 (CONTRIBUTING.md points to the kit's HANDBOOK and docs/HOW-TO-CHECK.md, says what
  a pull request runs (changed specs in Chromium; three browsers nightly) and names the Node version as `.nvmrc` pins it);
  01-08 (the README status paragraph is one line with links to TAGS, DECISIONS and OPEN; no dated list); 02-21 (in part:
  `db/pool.ts` no longer names `./roles` (the file `appRole.ts` does not use the pool); the migrations stay as they are
  (checksum rule); the note on TRUNCATE is not reached); 11-05 (in part: NIGHT-RUN.md uses `reports/logs/` and points to the
  HANDBOOK instead of CLAUDE.md "Testing"; shrinking the page or dropping it is the owner's call); 11-06 (in part: OPEN.md
  carries no master hash and no state date; the hold rule stays in OPEN.md, DECISIONS.md and BACKLOG.md until the owner says
  where it lives); 11-15 (in part: the sentence about an admin area "with a later version" is gone from operator-guide.md;
  the legacy upgrade paths and the version text stay (the owner's call)); 12-16 (in part: the pointers into CLAUDE.md in
  spec 12, the D70 row and fitFixPlay.spec now name the kit's HANDBOOK; spec 10's two empty-shell folders (`apps/admin`,
  `apps/embed-loader`) are gone from the tree (spec text changed: please read); the port statements and the `Test a match`
  wording stay (owner)).
  Left: 04-11 (needs the owner's word: which dev port is current (3900 in env.ts, 3903 in CLAUDE.md) is a configuration
  question; no config changed); 14-06 (left: ops (`ops/install.sh`, `ops/pull-backups.sh`), listed in #146 for review);
  11-03 (needs the owner's word: GO-LIVE.md is the release procedure; which dated notes go is his call); 11-04 (needs the
  owner's word: deleting MORNING.md (a session log) removes a document); 11-07 (needs the owner's word: admin-area.md is the
  owner's concept; which statement is right (estimated length, WP-19) is his decision); 11-08 (needs the owner's word:
  moving prod-readiness.md to docs/archive/ or deleting it); 11-09 (needs the owner's word: arena-look.md is the owner's
  look document; cutting 770 to 250 lines is his decision); 11-13 (needs the owner's word: archiving or deleting
  fit-audit.md); 11-14 (needs the owner's word: admin-values.md holds the owner's decisions of 2026-11-20; dropping its
  tables is his call); 11-16 (needs the owner's word: spec 01 contradicts itself on the draw interval, floors and widths;
  the spec governs, so the owner says which number is right); 11-17 (needs the owner's word: spec 01 section 13 and
  arena-look.md carry the same rules; which holds them is his call); 11-18 (needs the owner's word: spec 02 describes the
  planned stack; reducing it to what is built is a spec change); 11-19 (needs the owner's word: spec 03 is the security
  spec; its unbuilt sections and status table change only with his word); 11-20 (needs the owner's word: spec 04 (tables
  that do not exist, DB roles) is a spec change); 11-21 (needs the owner's word: spec 05 (the API listed twice, unbuilt
  endpoints) is a spec change); 11-22 (needs the owner's word: spec 06 (planned versus built realtime) is a spec change);
  11-23 (needs the owner's word: spec 07 (admin rights, embedding) is a spec change); 11-25 (needs the owner's word: spec 08
  (plans and the e-mail statement) is a spec change); 11-26 (needs the owner's word: spec 09 (install and layout) is a spec
  change); 12-17 (needs the owner's word: a status column for specs 13 to 15 marks which threats and work packages still
  apply).
- duplicate-structure (21): 01-02, 01-16, 01-24, 03-05, 03-09, 05-04, 06-09, 07-08, 08-12, 09-14, 09-17, 10-09, 10-15, 11-10,
  12-01, 13-08, 14-11, 15-05, 15-09, 16-02, 17-04.
- game-does-kit-work (2): 09-10, 10-16.
- magic-numbers (23): 01-12, 01-18, 01-23, 02-26, 03-15, 04-10, 05-17, 06-03, 06-11, 07-18, 08-07, 11-01, 12-04, 13-09, 13-10,
  13-13, 14-09, 15-01, 15-10, 16-11, 16-12, 16-17, 17-12.
- other (9): 02-25, 03-08, 03-24, 03-27, 03-28, 08-15, 12-15, 13-04, 17-15.
- security (8): 02-23, 02-24, 03-13, 11-24, 13-15, 14-13, 15-14, 17-19.
- special-cases (32): 01-04, 02-13, 02-17, 02-18, 02-30, 03-12, 03-16, 03-18, 03-19, 03-30, 05-06, 05-07, 05-09, 05-15, 07-07,
  07-17, 07-19, 08-11, 09-12, 09-13, 10-14, 12-10, 13-12, 14-05, 14-07, 15-06, 16-05, 16-08, 16-18, 17-06, 17-10, 17-13.
- stale-comment (21 open): 01-20, 02-07, 02-15, 02-31, 04-08, 06-08, 07-15, 08-14, 09-18, 09-19, 10-08, 12-13, 12-18, 13-11,
  14-02, 14-04, 14-12, 15-04, 15-12, 16-07, 16-15.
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
  Waiting for the owner: 01-20 (not reached: the finding drops two allowed origins (a config change), not only the comment);
  04-08 (not reached: integration tests, run in CI only); 12-13 (not reached: e2e files cannot be run tonight); 12-18 (not
  reached: e2e files cannot be run tonight); 13-11 (not reached: e2e files cannot be run tonight); 14-02 (not reached: e2e
  files cannot be run tonight); 14-04 (not reached: ops/.env.dev.example is an env file template, not touched tonight);
  14-12 (not reached: ops shell library, goes with the config/ops theme); 02-07 (not reached: many headers across the
  server, a medium row outside tonight's time); 02-15 (not reached: not taken in this pass); 02-31 (not reached: kit version
  pins in comments, the kit release owns them); 06-08 (not reached: not taken in this pass); 10-08 (not reached: not taken
  in this pass); 15-04 (not reached: not taken in this pass); 15-12 (not reached: not taken in this pass); 16-07 (not
  reached: decide.ts is also changed on dead-code and special-cases, taking it here would conflict at merge); 16-15 (not
  reached: not taken in this pass).
  Left: 07-15 (CSS/layout, waits for the kit rebuild); 08-14 (CSS/layout, waits for the kit rebuild); 09-18 (CSS/layout,
  waits for the kit rebuild); 09-19 (CSS/layout, waits for the kit rebuild).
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
