# Decisions

The owner's decisions that are still in force, newest first. Settled ones move to `docs/archive/`. Earlier numbered decisions
(D1 to D70) are in the specification (`docs/spec/`) and in git history.

## 2026-12-28

- Owner decision of 2026-12-28 (all games), the final result lists every place: the list scrolls in the kit's `ResultFrame` box
  with the own row held, so no place is left out. The admin setting `finalPlacementRows` ("Screens and texts", default 20) is
  removed. A stored screens document that still holds the key keeps loading (`screenSettingsOf` leaves retired keys out, test in
  `packages/contracts/src/config/screens.test.ts`).
- Owner decision of 2026-12-28 (all games), tap targets: inside dense lists they stay at the kit dense list's 24 px; single
  buttons outside lists keep `--sk-hit-target` (44 px). No game adds its own pixel rule for it. The owner item "larger tap
  targets for names on the phone" (decision of 2026-12-22) closes with it; the 24 px name buttons stay.
- Owner decision of 2026-12-28 (all games), the final result: it shows at least 3 other rows plus the player's own row; more
  rows show where there is room. It replaces D65's floor of at least 7 places (owner decision of 2026-11-24), so D65 stands
  without it. Bingo's own final-result frame (`WidePlacement`) is gone; the final placement is the kit's `ResultFrame` with
  its standard minimum, no configurable floor.

## 2026-12-26

- The owner decided the 21 rows of the audit night of 2026-12-26 that waited for his word (docs/BACKLOG.md, audit section):
  - Changed: 01-11 (the CLI's two-factor reset goes through the admin function `resetSecondStep`, so it has the same
    transaction, session end and audit entry) and 05-06 (one sentence per account error, from one mapper; one "too many
    tries" sentence).
  - Kept as they are: 02-23, 02-24, 13-15, 02-06, 02-27, 03-02, 02-16, 07-09, 09-17, 01-15, 07-17, 11-02 (the owner's assets
    stay).
  - 08-11 stays: the seed check keeps its own design, per the owner decision of 2026-11-01.
  - With the kit steps of the Umbau-Plan: 05-03, 05-05, 06-04, 07-07.
  - With the GitHub ruleset and kit pipeline decision: 01-06, 01-22.

## 2026-12-25

- Three admin settings are removed because their features were never built (`chore/remove-unused-settings`): the jackpot's
  `rollover`, the seasons' `announce` switch and the season effect type `revealNext` (with `revealTickets` of the effect state).
  Stored rulesets that still carry `rollover` or `announce` keep loading: the ruleset schema is a plain object and drops
  unknown keys (`ruleset.test.ts`). No migration for `revealNext`, because nothing ever stored it: the defaults
  (`defaults/common.ts`, `defaults/royaleShared.ts`) and the dev data (`dev/demoMatch.ts`) never held it (`git log -S` finds only
  its type name in two client files); the preset editor offers no effect type (`presetFields.ts:9-10`, no `effect.type` entry in
  `presetCatalogue.ts`), an edit is accepted only for a path the editor offers (`adminPresets.ts:109`) and a `count` can only be
  edited where the effect already has one; no other route writes a preset document (`adminSettings.ts` only restores earlier
  versions). A stored match snapshot may still carry `revealTickets: 0`; it is ignored.
- Owner decision of 2026-12-25: the role rows `security_admin` and `moderator` are removed (migration 0029), only where no
  account holds them; this replaces the rule of docs/concepts/admin-area.md (f) that the rows stay.
- Dead schema removed by migration 0029 (`chore/drop-dead-schema`): `matches.visibility`, `matches.aborted_reason`, the entry
  states `left` and `kicked` (rows in them become `eliminated`) and the role rows `security_admin` and `moderator`, each only
  while no account holds it (`ADMIN_ROLES` in `auth/sessions.ts` stays for a holder). No account is touched. The settings
  documents `security`, `rate_limits`, `branding`, `theme`, `notifications`, `chat`, `matchmaking` and `integrations` stay: their
  version rows are append-only (0021) and cannot be removed without lifting that protection.
- Security fixes are taken at once, also under the hold rule. Copilot's security review of 2026-12-25 (master c61bf26), all four
  findings confirmed on the code and fixed on `fix/security-1225`:
  1. The History's undo of a technical-settings version follows the rule of saving it: `technical.edit` and the recent second
     step standalone, `settings.edit` in website mode (`authorizeTechnicalEdit`, `adminTechnical.ts`, used by `adminSettings.ts`).
     Before, `settings.edit` alone was enough.
  2. Every socket intent (watch, follow, mark, host intents) re-reads the session (`renewSession`, `intents.ts`); an ended
     session is answered `UNAUTHORIZED` and the socket closes, leaving its rooms. Before, only host intents did.
  3. Socket.IO connection state recovery is off. It restores the old rooms and replays missed packets while it builds the
     socket, before the session middleware runs, so no room could be re-authorized first. Every reconnect watches again and loads
     the match over HTTP, as the client already did.
  4. "While you were away" is read with GET (changes nothing, answers `seq`) and acknowledged with
     `POST /matches/:code/away-summary/seen { seq }` under the origin and CSRF checks; the web client posts after each read.
- What the server keeps per match no longer grows until a restart (`fix/server-memory-per-match`). A match that is not running
  (lobby, finished, aborted), was not asked for within 5 minutes and has no screen in its room leaves the runner's cache
  (`MatchRunner.sweepIdle`, every minute from `realtime/matchRelease.ts`); the same release drops its live frame counts
  (`LiveSteps`), its shared replay (`LiveViews`) and its snapshot mark (`PgMatchStore`). A running match is never dropped. The
  lobby list reads with `peek`, which does not count as asking. `SocketLimits` forgets an address's log time after a minute.
  The earlier "restored rooms are not counted against the 3-room cap" does not arise: connection state recovery is off (above).

## 2026-12-24

- The open audit findings are fixed now (K182): a minimum release age of 3 days for npm (`.npmrc`), pnpm
  (`pnpm-workspace.yaml`, the kit exempt) and Renovate (`internalChecksFilter: strict`, so a young version waits); the kit's
  reusable workflows are pinned by the tag's full commit SHA with the tag in a comment; the copies (`e2e/websiteApi.ts`,
  `royaleShared.ts`) and the type-only import cycles are removed; `load` has a licence field.
- Code-scanning alerts #11 and #12 are dismissed as "used in tests" with the reasons of the morning sheet.
- Under "More below" only the part of an item that lies under the "More below" may fade. No item vanishes whole and no blank
  band appears. The viewer's pinned own row never fades and always stands whole.
- The owner tests after the kit's steps 1 to 4 are adopted: the list and fit rebuild, the two test tools, the header and bars by
  container queries, and the CSS cleanup. This replaces the earlier entry that he tests once kit v0.67.6 is adopted.
- The nightly run covers both modes, game mode and website mode; other tests and checks need not run in both. Bingo's nightly
  run gets website mode when the nightly workflow is next touched, at the latest with the kit's step 2.
- Until the kit's rebuild: no layout work on signs, fades, "More below" or pinned copies, and no picture runs on the old state.
  Only red CI, security and dependency updates and real game faults are fixed. No new work on Bingo's own account code.

## 2026-12-23

- The preview tool holds every screen the owner tests, on the fixed hardest data (`pnpm preview-matches`: waiting room, the round
  with the "1", between rounds as player and watcher, finished watched and played, the host's result, the pinned own row, the
  running host console).
- A name that does not fit ends in "…" after at least its first 10 characters (kit K177); the host console's standings take one
  width step so its grid fits its box (1024x600).
- Code-scanning alerts #11 and #12 are not dismissed by the session; the owner decides after seeing them.
- The owner's test waits for kit v0.67.2.
- The owner tests after the complete audit, not before (decision of 2026-12-22).
- Half rows under "More below" apply to lists only. A game board or the play area is always shown whole.
- `gh api` is allowed on this repository's own paths (`repos/weudlll-cyber/seasonal-bingo-royale/*`) so the audit runs
  unattended; GraphQL, any DELETE and any call that does not start with a path stay denied. Scan tools run as `docker run --rm`.

## 2026-12-22

- Rules: only rules that apply to all projects and make sense stay. The kit HANDBOOK is the one shared rule page; Bingo keeps a
  pointer to it (`CLAUDE.md`) and its own rules only.
- Every project gets smaller: code (without tests) and docs lines are counted before and after a task; Bingo ends smaller in both.
- All working states are merged to master now and regularly. A branch lives as long as one task and is merged when finished and
  checked. The server changes only when the owner runs his update; he tests master.
- A played match is needed only where the change can have altered what the match shows.
- Read-only commands may be chained (git status/log/diff/show, ls, cat, rg, wc and the like); anything that changes state stays
  one command per call. The command guard allows the read-only chains.
- Decisions stay in this one file; settled ones move to `docs/archive/`; `CLAUDE.md` says where.
- Bingo stays installable standalone with its own login (rule of 2026-11-02). Embedded in the website, only the website's login
  is reachable. The own login is not removed after the release; the earlier proposal to remove it is rejected.
- Lists (kit v0.67.0): a list's minimum rows show whole, a half row under the "More below" sign is allowed, and headings are
  never cut.
- Sliding rows that overlap while they move are not a fault. Name targets of 24 px on the phone are not a fault for this release;
  larger ones are an open item in the backlog.

## 2026-11-20

The owner's decisions on the inventory of fixed values (524 values; the inventory itself is gone, the code owns each value).

- Who may change a value, as four classes: organizer per match (27 values, in the preset's "For the organizer" part), admin
  (229, in the admin area), server only (105: ports, database, secrets, domain, resource limits; never in the admin area) and
  stays fixed (163, never in the admin area).
- Where the admin values live: rulesets' groups (draws, marking, scoring, seasons, stages, jackpot, lobby) in Presets; the
  leaderboard and league in League; sessions, sign-in, rate limits, sockets and mail in Technical; lists, recap, the live
  screen, timers and host form defaults in Screens and texts. Each value's bounds are the code's technical limits
  (`ruleset.ts`, `technical.ts`, `screens.ts`, `league.ts`). Development-only values are not in the admin area.
- Stays fixed (never settings), because a stored match is rebuilt or replayed from them or a decision names them: the card
  (5 x 5, centre cell, column ranges, numbers 1 to 75, one cell per season, four seasons, a card for every player), the seed
  length (32 bytes, the fairness proof), the draw and scoring shapes, Season Complete means all four seasons and counts once
  per match, the shield rules (spec 01 §8.2), the tie-break order (spec 01 §8.4), the final's winners (spec 01 §7.5), the
  jackpot once per match (spec 01 §8.5), a percentage cut rounds up (D18), equal board rows share a rank and ranks count
  1, 2, 2, 4 (D28), a match with any bot earns no league points, the recap card order (design decision NIGHT-7), and the
  intent acknowledgement timeout.
- The client keeps no copy of a server limit (title length, players 2 to 200, password and name lengths, the countdown text,
  the draw-interval placeholder): it reads them from the server's `LIMITS`.
- The text "Too few players joined within 24 hours" takes the value of the ruleset's `lobby.openMsAsync`.
- Bots (filling a match) stay development only; no preset offers them.
- Values read at server start (guests switch, e-mail confirmation switch, socket caps, website feed interval) become settings
  read from the database; the environment value is only the first default.
- The admin area shows only values the game reads: `lobby.maxPlayers`, `lobby.openMsRealtime`, `lobby.startRule` and
  `lobby.lateJoin` are wired up when built or left out.
- Development tools (Test a match defaults, time travel, demo league, fast test rules) are not in the admin area.
