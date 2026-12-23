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
- Row lines of the lobby card carry `data-sk-row` (kit v0.67.0, taken in the kit night of 2026-12-23).

### Findings of the fit and the played match, to look at again after the kit's v0.67.0

- Parts without a stop point (K171; docs/concepts/arena-look.md "Where a part stops shrinking or growing"): the watched
  card's cut name, the final list, the two season badges.
- Kit findings of 2026-12-22, named in docs/MORNING.md: the "More below" sign's jump at 390x844 (`signJumps`), the sliding
  rows over each other (not a fault, owner decision), the 24 px targets (above).
- Sweep: the nightly sweep on master was red from 2026-12-15 (run 50956552998: the standalone player screens at 390x844 and
  320x568, 32 px); judged again on the first nightly after the merge of 2026-12-23.
- NEW findings of a played match are the owner's to decide, each time anew; findings taken while rows move are shown to the
  owner, never dropped by a rule (2026-12-14).

### Needed from the website repository

Delivered by the website (PR #42, 2026-11-04): the authorize endpoint, the nginx include and Caddy routes mount, the login
returning to `next`, the account-changes feed, the install record. Still open there: the link to
`https://<site domain>/games/bingo/` on the games page, the open-rounds widget reading docs/OPEN-ROUNDS.md, and its "Open" and
"Play" links of a "Coming soon" card that show "Page not found" (reported 2026-12-05; testers open the game address directly).

Later: sounds (D56); an embeddable call view at a predictable URL per call (spec 01 §12a, 07 §6a). Optional inputs: app icon
(PNG 512×512) and sounds (assets/README.md).

## Part two — closed

In git history: `git log --follow docs/BACKLOG.md`.
