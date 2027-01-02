# Open — short view

Full list: [BACKLOG.md](BACKLOG.md) part one. Decisions: [DECISIONS.md](DECISIONS.md), settled ones in
`docs/archive/`. Rules: [CLAUDE.md](../CLAUDE.md) and the kit's HANDBOOK.

## State

- **Master:** CI on it green (the hash is in git, not here). Kit v0.70.0 pinned on `chore/step-a` (2027-01-02; master has v0.69.0, adopted in PR #157, merge commit a618abe, 2026-12-31), pinned to the tag's commit `b8b6fc1030d673672a9afac25c5a992207d38722` (package.json, the five workflow lines and `ops/kit`, which the v0.70.0 ops folder leaves as it was); the security updates of #158 (74a53ef) are in. On master:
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

- Pause screen at 1024x600 as player: the left column runs past the foot and the page scrolls (picture m101 in
  `sbr-review\played-0.68.0-new`): next round (owner decision of 2026-12-30).
- The held own row judged against the row it covers (denseEnough and seenBox) is closed in the kit v0.69.0 (K318, the
  probe's reach): the played match on the re-pin shows whether any `smallTargets` finding stays. The 3 standings scrollbars
  are not reproduced: the nightly master run shows whether they recur.
- the nightly run gains website mode, at the latest with kit step 2 (both modes: game and website; other checks in one):
  the Played match runs both modes since 2027-01-01 (`play.yml`, a matrix of `standalone` and `website`).
- Owner decisions of 2027-01-01 (details: BACKLOG "The screen bench"): the final-result page at the owner's windows (the docked
  main scrolls; "Whole match log", "Verify this match" and the back link are cut off, heavy run 53136494116) is fixed with step A
  (the main is at rest in heavy run 53168122783; BACKLOG "The screen bench"); the recap carousel pauses under reduced motion (paging by a button), built in
  step A on `chore/step-a` (2027-01-02); Vitest isolate stays on; the next pages for the
  data/view split are the leaderboard and the profile (with seeded league rows), then account and admin.
- Step A on `chore/step-a` (draft PR #162, kit v0.70.0): four kit findings stay with the kit, nothing is worked around: the headless
  Panel (66 px against the probe's 77), the compact recap's ranking row (31 px against 36), the Podium rows form (no season
  colours, a long name wraps), the emblem in the bench's arena pictures. Details and the fixes of the Sweep's findings: BACKLOG
  "The screen bench".
- Step A, question for the owner: at 1024x600 in the website (docked main 337 px, 387 px on the final result) the classic columns
  stand 0.2 px from the fit's floor, on master as on the branch, so the owner view is green or red from run to run (classic 15
  findings on master, 0 to 198 on the branch); the final result is over at the floor on master as well, and the climber scene is
  too wide there on master. No part is taller than master's. Proposal: leave it, as the window is below the owner's windows
  (1280x630, 1279x663, 390x844); or ask the kit for a fit that keeps its decision between two runs at the floor (a kit finding).
- Step A, question for the owner: the owner view's one recap ellipsis ("Preview_Member (you)", round2-between, 1920x950, 4 px) came
  back in one of four runs: the compact recap's name ends in "…" by the rule of 2026-12-14 when the columns lack room, and the
  probe flags it when a scene has the moved mark and both notices. The branch's row has as much room as master's. Proposal: leave
  it (the rule is the owner's); or decide that the recap's name may never be cut at the owner's windows and give the recap column
  more width than the mid column there (a layout change, not for step A).
- KF-28 (the foot shadow under the held own row) is closed in the kit v0.69.0 (K304); Bingo works nothing around it.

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
