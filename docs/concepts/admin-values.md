# Admin area — fixed values

The inventory of 524 fixed values of 2026-11-20 (one table row per value) is gone. Its decisions are in
[DECISIONS.md](../DECISIONS.md) under 2026-11-20: the four classes (organizer per match, admin, server only, stays fixed),
where each group lives in the admin area, what stays fixed and why, and the decisions on the open points.

The values themselves are in the code, which is the one source of each current value and bound:

| Group                                       | Where                                                                         |
| ------------------------------------------- | ----------------------------------------------------------------------------- |
| Rulesets (every preset value and its bound) | `packages/contracts/src/config/defaults/`, `ruleset.ts`, `presetCatalogue.ts` |
| League and leaderboard                      | `packages/contracts/src/config/league.ts`                                     |
| Sessions, sign-in, rate limits, sockets     | `packages/contracts/src/config/technical.ts`                                  |
| Lists, recap, the live screen, timers       | `packages/contracts/src/config/screens.ts`                                    |
| Limits the client reads                     | `packages/contracts/src/config/limits.ts`                                     |
| Server environment (server only)            | `apps/server/src/config/env.ts`                                               |

The admin area itself is described in [admin-area.md](admin-area.md).
