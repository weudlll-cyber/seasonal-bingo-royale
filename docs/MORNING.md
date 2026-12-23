# Morning sheet — 2026-12-23 (parts A and B)

The night of 2026-12-22/23 is in git history (merges `e4694dc`, `611a45d`, `6487d4d`, `61c6025`, `aa6efd8`; #98 stays open;
the own login is unreachable embedded, locked by `websiteLogin.integration.test.ts`).

## Part A

- CI of the `aa6efd8` merge (run 51261129868): `security`, `scan`, `changes`, `docs` passed; `verify`, `e2e`, `image` and
  `coverage-integration` were skipped (docs only); ZAP raised warnings, not blocking.
- The nine proposals: guests, the colour literals, `useSettle` and the reduced-motion `!important` stay (nothing to build); the
  colour test now covers the stylesheets (`noFixedColours.test.ts`); `results.css` is 299 lines; the 24 px control finding is
  gone from the sweep with kit v0.67.0, so no rule was needed. Not done: the kit-versus-website colour comparison and the
  stale-branch report.
- Renovate: only #98 (TypeScript 7) is open; it stays.
- Sweep on master with kit v0.67.0 (run 51306416945): BACKLOG "Findings of the fit and the played match" names each kit
  finding with screen, window, branch and commit. Two Bingo findings are open (below).
- Selectors naming kit internals: all 23 kit class and attribute names in the stylesheets exist in v0.67.0. Two batches were
  removed and compared at 1280x630@1.5 and 1279x663@1.5, both reverted: `shell.css` `#root.sk-docked-page > .shell-main`
  (the lobby lost 36 px and a line: worse) and `playerPills.css` `.sk-docked-main > .waiting.fit-window` (the waiting room's
  body no longer fills the screen: worse). The rest are Bingo's own rules for kit parts, each an owner decision. Removed:
  three custom properties nothing reads. No test was dropped.
- Final check at the three windows: 31 pictures viewed at full size, no new fault.
- Lines: code (no tests) 47,243 → 47,235; docs 6,952 → 6,938.

## Open, with a proposal

1. 1024x600 16 px (not an owner window): the host console's grid is 969 px in a 952 px box (`.wide-grid--round`), and the
   result screens cut the player's name in the right column (`.wide-grid--result`). Proposal: end the name in "…" there and
   take one step of width from the host console's standings; needs your word because names never break (2026-12-06).
2. Phone standings (390x844): the pinned own row shows its first line above the sign, its figures line is under the sign.
   Proposal: a kit finding if the copy should stand whole above the sign; nothing built around it.
3. Three sign findings come from the kit's probe (absolute badges inside scrolled content). Proposal: run the sweep once on
   master with v0.67.1 (K220) and judge them again.
4. e2e `playerFit.spec.ts:514` failed once on v0.67.1 (1280x720 16 px: the pinned own row covered `standing-bot-10`) and passed
   on the re-run of the same commit. Proposal: watch the next runs; if it returns it is a kit finding (sign, K220).
5. The held states of the preview: `pnpm preview-matches` holds only two matches between rounds. Proposal: extend it to the
   other states (waiting room, finished watched, finished played, host's result), or accept the played-match tool for those.

## Part B

- Kit v0.67.1 was tagged during the day: adopted first (#116, merge `55464de`; no game change needed, Bingo set no
  `--sk-scroll-ground`). CI green on the second run (see 4 above). Settings change (#115, merge `73dd713`): `gh api` on this
  repository's own paths allowed, the blanket deny replaced by six narrow ones (7 insertions, 1 deletion in `.claude/settings.json`).
- Audit PR #117 (merge `716adf0`). Fixed: checkouts keep no credentials (zizmor `artipacked`, ten places), the GCM tag length is
  pinned in `decryptSeed` (`codec.ts:136`), the dummy password hash uses a random UUID, not `Math.random` (`password.ts:64`,
  code scanning #2). Added: job `audit` in the nightly `knip.yml` (jscpd, actionlint, zizmor, gitleaks, osv-scanner; report
  only, pinned containers).
- Clean: knip, `pnpm audit`, osv-scanner (628 packages), gitleaks (963 commits), Trivy fs (lockfile and Dockerfile) and Trivy
  image (alpine and node packages, no CVE of medium or higher), actionlint, tsc with noUnused. Licences of the production
  dependencies: MIT, ISC, BSD, Apache-2.0, MIT-0 and one MPL-2.0 (web), all usable under AGPL-3.0-or-later.
- Open, in BACKLOG "Findings of the audit" with file:line and a proposal: three copies, four type-only import cycles, the kit's
  workflow pins by tag, the missing minimum release age (npm, pnpm, Renovate), accepted Semgrep hints, the `license` field.
- GitHub: vulnerability alerts enabled. Open alerts: dependabot 0, secret scanning 0, code scanning 3 (#2 fixed here; #11 and
  #12 are test code, dismiss in the web settings). Not done: axe in the dark theme (the sweep checks light only) and the full
  docs-against-code read; a sample showed no difference.
- Preview (production frame, database `sbr_preview1223`, the old `sbr_preview` has a changed migration checksum and was left
  alone): badge `bingo 716adf0c15ca` equals master. `http://127.0.0.1:4491/preview/`; sign in with the switch on that page.
  You play (between rounds): `http://127.0.0.1:4491/games/bingo/#/match/2EPQWY`, console `#/host/2EPQWY`. You watch (between
  rounds): `#/match/F9N7BQ`, console `#/host/F9N7BQ`. The other states are not held (question 5).
- Lines: see the commit log of #117; code grew by 38 lines of workflow (`knip.yml`) and 4 of source, docs by 18 (BACKLOG).
