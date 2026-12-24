# Open — short view

State of 2026-12-24. Full list: [BACKLOG.md](BACKLOG.md) part one. Decisions: [DECISIONS.md](DECISIONS.md), settled ones in
`docs/archive/`. Rules: [CLAUDE.md](../CLAUDE.md) and the kit's HANDBOOK.

## State

- **Master:** `cb5e53e` (the commit before this page), CI on it green. Kit v0.67.6 adopted (the nightlies run on it). On master:
  the game's own admin area, the real game (accounts, live and asynchronous matches, host console, leaderboards, profiles), the
  install and the `sbr` CLI.
- **VPS:** v1.2.0 (since 2026-12-05). The server changes only when the owner runs his update; he tests master.
- **Origin:** only master and Renovate's own branches. Renovate PR #98 (TypeScript 7) is open: typescript-eslint 8.77.0 allows
  typescript `<6.1.0` only, so `eslint .` fails; Renovate rebases it once typescript-eslint supports TypeScript 7.
- **Preview:** stopped (2026-12-24).

## The plan

Plan: https://claude.ai/artifact/RqiEhKs4HYp6MNzcaz4gNt. Bingo adopts only released kit versions (rule A).

- Kit, before the owner's test: step 1 list and fit rebuild; step 2 two test tools with night-to-night comparison; step 3 header
  and bars by container queries; step 4 kit CSS cleanup.
- After the owner's test: accounts module and points, settings from one value list, one installer.

## Hold until the kit's rebuild is released (DECISIONS 2026-12-24)

No layout work on signs, fades, "More below" or pinned copies; no picture runs on the old state. Only red CI, security and
dependency updates and real game faults are fixed; no new work on Bingo's own account code.

When the rebuild is released, Bingo changes:

- drops `useScrollHint` (Playback, PlayerPills) and `useWholeItems` (InterludeCards, the cut's two-line "and N more");
- removes the `data-sk-own-pin` copies with their tests and CSS (the in-list row carries `data-sk-own`);
- the nightly run gains website mode, at the latest with kit step 2 (both modes: game and website; other checks in one);
- then one final picture run, viewing every picture.

## Where things are

- Open work that matters next: [BACKLOG.md](BACKLOG.md) part one: the kit findings of the sweeps, the work packages WP-09 to
  WP-15 and WP-27 remainders, WP-16 to WP-26 and WP-28 to WP-30 not started, the load measurement on the VPS, the website
  repository items (games-page link, open-rounds widget, embeddable call view), the first real match as the practical check.
- Owner items: larger tap targets for names on the phone (nothing built); protect the release tags and require the CI checks
  on master (GitHub rules).
- Preview and review tools: the preview section of [HOW-TO-CHECK.md](HOW-TO-CHECK.md): `pnpm preview`, `pnpm preview-matches`,
  ports 4491 and 3903, sign in as 1001, 1002 or 1003. Pictures go to `C:\Users\<owner>\sbr-review\`.
