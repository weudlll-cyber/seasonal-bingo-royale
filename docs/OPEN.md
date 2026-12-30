# Open — short view

Full list: [BACKLOG.md](BACKLOG.md) part one. Decisions: [DECISIONS.md](DECISIONS.md), settled ones in
`docs/archive/`. Rules: [CLAUDE.md](../CLAUDE.md) and the kit's HANDBOOK.

## State

- **Master:** CI on it green (the hash is in git, not here). Kit pinned to the v0.68.0 tag's commit `994688dbe78404588ea7b9f5e21eb4cf84bfa80e` (package.json, the five workflow lines and `ops/kit`). On master:
  the game's own admin area, the real game (accounts, live and asynchronous matches, host console, leaderboards, profiles), the
  install and the `sbr` CLI.
- **VPS:** v1.2.0 (since 2026-12-05). The server changes only when the owner runs his update; he tests master.
- **Origin:** master, Renovate's own branches, and two kept for the owner: `audit/simpler-2026-12-25` and `proto/simple-fit`.
  Renovate PR #98 (TypeScript 7) is open: typescript-eslint 8.77.0 allows
  typescript `<6.1.0` only, so `eslint .` fails; Renovate rebases it once typescript-eslint supports TypeScript 7.
- **Preview:** stopped (2026-12-24).

## The plan

Plan: https://claude.ai/artifact/RqiEhKs4HYp6MNzcaz4gNt. Bingo adopts only released kit versions (rule A).

- Kit, before the owner's test: step 1 list and fit rebuild; step 2 two test tools with night-to-night comparison; step 3 header
  and bars by container queries; step 4 kit CSS cleanup.
- After the owner's test: accounts module and points, settings from one value list, one installer.

## After the kit's rebuild (v0.68.0, adopted)

Open:

- v0.68.0 is adopted on master: PR #150 merged 2026-12-30, merge commit 19a7c58 (owner decision of 2026-12-30, after the NEW
  findings were sorted). #153 and #154 are retargeted to master and wait for the planner's review.
- Pause screen at 1024x600 as player: the left column runs past the foot and the page scrolls (picture m101 in
  `sbr-review\played-0.68.0-new`): next round (owner decision of 2026-12-30).
- Kit finding draft: the held own row is judged against the row it covers (denseEnough and seenBox); it goes to the kit
  through the main planner, Bingo works nothing around it. The 3 standings scrollbars are not reproduced: the nightly
  master run shows whether they recur.
- the nightly run gains website mode, at the latest with kit step 2 (both modes: game and website; other checks in one).
- kit finding KF-28 (a one-device-pixel line from the box's foot shadow under the held own row, final result as player at
  1280x630@1.5): decided 2026-12-29, fixed in the kit's v0.69.0, not before the tag; Bingo works nothing around it.

## Where things are

- Open work that matters next: [BACKLOG.md](BACKLOG.md) part one: the kit findings of the sweeps, the work packages WP-09 to
  WP-15 and WP-27 remainders, WP-16 to WP-26 and WP-28 to WP-30 not started, the load measurement on the VPS, the website
  repository items (games-page link, open-rounds widget, embeddable call view), the first real match as the practical check.
- Owner items: protect the release tags and require the CI checks on master (GitHub rules).
- Audit rows that waited for the owner's word: all 21 decided on 2026-12-26 ([DECISIONS.md](DECISIONS.md)). 01-11 and 05-06
  are fixed; the 12 kept rows and 08-11 are off the open lists; 05-03, 05-05, 06-04 and 07-07 wait for the kit steps; 01-06 and 01-22 wait
  for the GitHub ruleset and the kit pipeline decision.
- Audit of 2026-12-25, decided 2026-12-29: 01-27 (unused seeded rows) is left until a migration is due anyway; 16-04
  (configuration defaults) is left; the exact values and lines the removal would change are listed in BACKLOG (shown
  2026-12-30: four `lobby` values of the four shipped rulesets disappear, nothing else); 10-11 (null
  display name): measured 2026-12-30, no account has one (only a guest's session does, and its answer carries no account),
  so no picture; whether the session type moves to contracts is for the owner (BACKLOG); 10-09 (route
  encoding): measured 2026-12-30, it causes no visible fault (no existing value needs encoding), so it is not called a
  fault; the asymmetry is latent (BACKLOG); 16-01 and 16-02 stay
  on the list as a design question.
- Preview and review tools: the preview section of [HOW-TO-CHECK.md](HOW-TO-CHECK.md): `pnpm preview`, `pnpm preview-matches`,
  ports 4491 and 3903, sign in as 1001, 1002 or 1003. Pictures go to `C:\Users\<owner>\sbr-review\`.
