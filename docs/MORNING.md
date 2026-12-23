# Morning sheet — night chain of 2026-12-22/23

## Merged

| Part                           | PR   | Merge commit                       | CI                                   |
| ------------------------------ | ---- | ---------------------------------- | ------------------------------------ |
| 1 Owner answers + kit v0.66.11 | #105 | `e4694dc`                          | master run 51199582329 green         |
| 1 Renovate minor/patch         | #104 | `611a45d`                          | master run 51216031839 green         |
| 2 Simplification               | #110 | `6487d4d`                          | master run 51210640440 green         |
| 3 Kit v0.67.0                  | #111 | see git log (merge commit of #111) | green on the branch before the merge |

Branches `fix/owner-answers-2026-12-15`, `audit/2026-12-23` and `chore/simplify-2026-12-23` are deleted. #107 is closed.
**#98 (TypeScript 7, `verify` red) stays open.**

## Lines, whole night (master before the night `dd089dd` → part 3)

|                    | Before | After        |
| ------------------ | ------ | ------------ |
| Code without tests | 47,297 | about 47,226 |
| Docs               | 14,047 | about 6,900  |
| Tests and e2e      | 41,754 | about 43,970 |

Bingo is smaller in code and in docs. Tests grew: the own-login lock, the command-guard chains, the card-grid class check.

## Own login in embedded mode

Not reachable. In website mode every own-login route answers 404: register, login, password reset, 2FA, dev sign-in and the
local accounts list. `apps/server/test/websiteLogin.integration.test.ts` now locks all of them (it passed at once; the
routes were already closed). Guests (watch only) stay a switch.

## Nightlies on master `611a45d`

- CI, browsers, played match, knip: green. CodeQL runs on Mondays (the on-push runs are green).
- **Sweep (run 51230809790): red**, on the pre-v0.67.0 kit. Findings: the sign's words outside their strip (1920x950, 32 px,
  five screens); a fitted screen scrolling at 1024x600 (three screens); small controls (26 px at the owner's two windows,
  39 px at 1920x950 32 px). The sign was rebuilt in kit v0.67.0, so judge the first sweep after this merge. The 24 px targets
  are not a fault by the owner's decision.

## Visible changes

- "More below" is an overlay on the box's bottom edge; a half row or card under it is allowed (kit v0.67.0).
- Amber and hint colours come from kit tokens. The light-mode hint is a little darker (contrast about 5.7).
- Card grid sizes are classes; 11 `!important` are gone.
- Checked at 1280x630@1.5, 1279x663@1.5 and 390x844 (lobby, waiting room, player round, host, standings, spectator, between
  rounds, result): titles whole, no cut heading, no new fault.

## Questions, each with a proposal

1. Guests (watch only) in website mode: keep as a switch. Proposal: keep.
2. Colour literals left: gloss gradients, ball machine palette, `--look-lilac`, white alphas, `#fff` discs. Proposal: leave; they
   are art, not theme.
3. `useSettle` (fade of swapped watched cards): the kit has no part for it. Proposal: keep until the kit offers one.
4. Sweep control findings (24–39 px) against the owner's decision. Proposal: have the sweep skip 24 px targets.
5. The colour test covers TS only. Proposal: extend it to CSS.
6. `motion.css` keeps `!important` for reduced motion. Proposal: keep (it must win).
7. About 50 selectors name kit internals and are not yet reviewed against v0.67.0. Proposal: one pass after the first green sweep.
8. `results.css` is 302 lines (limit 300). Proposal: split in the next task.
9. Still open: the kit-versus-website colour comparison and the nightly stale-branch report.
