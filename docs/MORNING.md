# Morning sheet — 2026-12-24 (parts A, B and C)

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

1. 1024x600: done on 2026-12-23 (names end in "…" after 10 characters; the host console's standings give way like the pause's).
2. Phone standings (390x844): done with kit v0.67.2; seen again on v0.67.3: the pinned own row stands whole (name, rings,
   "0 pts") above "More below".
3. Three sign findings come from the kit's probe (absolute badges inside scrolled content). Proposal: run the sweep once on
   master with v0.67.1 (K220) and judge them again.
4. e2e `playerFit.spec.ts:514` failed once on v0.67.1 (1280x720 16 px: the pinned own row covered `standing-bot-10`) and passed
   on the re-run of the same commit. Proposal: watch the next runs; if it returns it is a kit finding (sign, K220).
5. The preview tool holds all seven screens (done on 2026-12-23; links in part C).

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
- Preview: replaced in part C.
- Lines: see the commit log of #117; code grew by 38 lines of workflow (`knip.yml`) and 4 of source, docs by 18 (BACKLOG).

## Part C

- Merges (CI green on each merge commit): #114 `da7cc76` (its master CI is red: the e2e job, `playerFit.spec.ts:514`, the same
  pinned-row finding as below; not re-run; every later merge is green), #115 `73dd713`, #116 `55464de`, #117 `716adf0`, #118 `0b6c48e`, #119 `efa9199`
  (preview tool with seven screens; names at 1024x600), #120 `e408311` (kit v0.67.2), #121 `f85e623` (kit v0.67.3; nothing
  required of Bingo; `ops/kit` already equal to the kit's).
- Final check at 1280x630@1.5, 1279x663@1.5 and 390x844, viewed at full size: host console running, result (player and host),
  between rounds, phone standings. The own name `Sweep_Player_Maximiliane` is whole at all three windows. One visible point
  at 1279x663 (between rounds, watching): the pinned own row sits over a half-cut row (#6) and a faint "pts" shows under
  it. Proposal: a kit finding (screen between rounds, window 1279x663@1.5, branch master, commit `f85e623`); nothing built.
- Code scanning alerts #11 and #12 are open and not dismissed; you decide.
  - #11 `js/bad-code-sanitization` (error), `e2e/acceptance/fitProbe.ts:290`: lines 288-290 build the script from the probe's
    own functions (`PARTS.map((f) => ...f.toString()...)`) and the module's constant `FIELDS` (`JSON.stringify(FIELDS)`) and
    inject it with `page.addScriptTag`. Test-only: Playwright code that runs against the page under test; no user input.
  - #12 `js/incomplete-sanitization` (warning), `apps/server/test/authzMatrix.integration.test.ts:283`:
    `route.path.replace(':code', code).replace(':id', '0').replace('*', 'index.html')` replaces only the first `*`. Test-only:
    a URL builder over the test's own route table; the only path with `*` is `/*` (line 119).
- Nightly sweep: it failed on 12-21, 12-22, 12-23 and on the manual run of 12-23 10:12 (run 51306416945; `fitAudit.spec.ts:526`
  "the sweep found nothing": 30, 8 and 6 findings in the three parts). All of those ran before the fixes of the day merged;
  the run of 12-24 02:41 is the first on current master and decides. Its result is not known when this is written.
- e2e flakes seen again: `playerFit.spec.ts:514` (pinned row covers `standing-bot-10`; also the red master run above) and
  `startScreens.spec.ts:123` (the "Starting in" countdown) failed once on #120 and passed on the re-run. Proposal: if the first returns it is a kit finding
  (screen player round standings, 1280x720 at 16 px, test `playerFit.spec.ts:514`); the second is a timing flake, watch it.
- Preview (production frame, database `sbr_preview1224`): badge `bingo f85e623a5a16` equals master. Sign in with the switch on
  `http://127.0.0.1:4491/preview/`. Player screen `http://127.0.0.1:4491/games/bingo/` + the hash, host console the same:
  1. Waiting room: `#/match/YTBXCE`, `#/host/YTBXCE`
  2. Round 1 running, own row pinned, running host console: `#/match/VBWBZS`, `#/host/VBWBZS`
  3. The watcher sees the "1" disc: `#/match/ZJMQH5`, `#/host/ZJMQH5`
  4. You play, between rounds: `#/match/Q6SUPV`, `#/host/Q6SUPV`
  5. You watch, between rounds: `#/match/5ZFNE2`, `#/host/5ZFNE2`
  6. Finished, watched (the host console is the host result): `#/match/SCGPTE`, `#/host/SCGPTE`
  7. Finished, played: `#/match/YQHJBP`, `#/host/YQHJBP`
     This sheet's own merge adds a docs-only commit, so the badge will then differ from master by that commit.
