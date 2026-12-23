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
    Bingo findings, open (owner decision of 2026-12-06, names never break; proposal in docs/MORNING.md): at 1024x600 the host
    console grid is 969 px in 952 px (`.wide-grid--round`, wideColumns.css:45) and the result screens cut the player's name
    (`.wide-grid--result`, wideColumns.css:136).
- NEW findings of a played match are the owner's to decide, each time anew; findings taken while rows move are shown to the
  owner, never dropped by a rule (2026-12-14).

### Findings of the audit of 2026-12-23 (master 73dd713; fixed ones are in the commit log)

- Copies (jscpd, 12 lines): `e2e/playColumns.spec.ts` / `e2e/speedWindowBar.spec.ts` (15), `e2e/backToWebsite.spec.ts` /
  `e2e/websiteLogin.spec.ts` (16), `packages/contracts/src/config/defaults/royaleAsync.ts` / `royaleRealtime.ts` (40; defaults
  stay unless asked). Proposal: lift the two e2e copies into one helper each; leave the defaults.
- Import cycles, type-only so erased at run time (dependency-cruiser): `playback.ts` and `game/labels.ts`, `game/matchRoom.ts`
  and `useLiveMatch.ts`, `components/FinalPlacement.tsx` and `Playback.tsx`. Proposal: move the shared types to a small file.
- Workflows: the kit's reusable workflows are pinned by tag, not SHA (zizmor `unpinned-uses`: ci.yml:67, ci.yml:260, play.yml:26,
  release-dry.yml:28, release.yml:50); that is kit policy, so a question for the kit. `./.github/actions/setup` style hints: ignore.
- Supply chain (Semgrep): no minimum release age in `.npmrc`, `pnpm-workspace.yaml:8` and `renovate.json:18-38`. Proposal:
  `minimumReleaseAge` of 3 days in both; it delays updates, so the owner decides.
- Accepted: Semgrep `spawn-shell-true` in `e2e/previewStart.mjs` and `previewGame.mjs` (developer tools, fixed commands, Windows
  needs the shell for pnpm); `quicktest.ts:52` (a development route); `accountText.ts:34` (the server's own limits);
  `presetFields.ts:65` (paths from constants); `ops/examples/nginx.conf:32` and `ops/lib/config.sh:53` (examples).
- The workspace packages (`@sbr/*`) have no `license` field. Proposal: `AGPL-3.0-or-later` in each package.json.
- Code scanning alerts #11, #12 are test code (the probe sent to the page, a template with one `:code`): dismiss as "used in
  tests" in the web settings; #2 was fixed (password.ts, a random UUID in the dummy hash).

### Needed from the website repository

Delivered by the website (PR #42, 2026-11-04): the authorize endpoint, the nginx include and Caddy routes mount, the login
returning to `next`, the account-changes feed, the install record. Still open there: the link to
`https://<site domain>/games/bingo/` on the games page, the open-rounds widget reading docs/OPEN-ROUNDS.md, and its "Open" and
"Play" links of a "Coming soon" card that show "Page not found" (reported 2026-12-05; testers open the game address directly).

Later: sounds (D56); an embeddable call view at a predictable URL per call (spec 01 §12a, 07 §6a). Optional inputs: app icon
(PNG 512×512) and sounds (assets/README.md).

## Part two — closed

In git history: `git log --follow docs/BACKLOG.md`.
