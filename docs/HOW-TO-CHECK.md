# How to check Seasonal Bingo Royale

Commands only. What runs where, and the rules behind it: the kit's HANDBOOK "How we check" (`../seasonal-kit/docs/HANDBOOK.md`).
Long output goes to `reports/logs/` (git-ignored); read only the failing part. When a check had to be searched for, write the
way that worked here in the same commit.

Ports: `pnpm dev` 3900 / 5390; browser tests 3901 / 5392 (database `sbr_e2e`); PostgreSQL 5490; Mailpit 1090 / 8490; preview 4491
and game 3903 (database `sbr_preview`); pictures `C:\Users\<you>\sbr-review\play-latest\`. Never another game's port or folder.

## Where a check runs (owner decision of 2027-01-01)

Locally only what takes under 5 minutes and only for what changed: lint, typecheck, the unit tests of the touched package, an
integration test file of a touched server module. Everything longer runs in a GitHub workflow and is read from there: the
nightly runs (CI, Browsers, Sweep, Played match), the screen bench and its baseline (`browsers.yml`, `what: bench` and `what: baseline`), picture sets and whole-repo gates. Never two
heavy commands at once on the owner's PC. A limit is 2 to 3 times the normal time of the thing it guards, never a bare higher
number; a long run is split into parts so that a restart repeats only the stopped part; a wait for a page "at rest" that runs
to its limit is a fault of the page and is written down with file:line, its limit is not raised. The limits that were hit:
"Limits that were hit" at the end.

## Which run proves what (owner decision of 2027-01-01: the screen bench replaces big runs for visible changes)

- A change to how a screen looks is proven with the bench: the screen is drawn from its recording at the owner's windows
  (1279x663@1.5, 1280x630@1.5, 1920x1200) and the phone (412x915@2.625) and compared with the baseline artifact ("The baseline"
  below). Whoever makes the change opens every picture that differs. No Played match and no Sweep for that.
- Played match (both modes), Sweep and Browsers run once at the end of a whole rebuild, or when the change touches the game's
  flow, the server, or what a recording contains. Never per piece, never per fix.
- A screen that has no recording yet gets its recording and mount first, in the same task, if the task changes that screen.
- After a merged visible change the baseline is taken again on master (`what=baseline`), so the next comparison starts from
  today's state.

## Locally, every change

    pnpm exec eslint <files> --max-warnings 0
    pnpm exec prettier --check <files>
    pnpm exec tsc --noEmit -p apps/web
    pnpm typecheck
    pnpm exec vitest run <test file or package> --reporter=dot
    pnpm exec vitest run --config vitest.integration.config.ts <integration test> --reporter=dot
    pnpm audit --audit-level high
    pnpm exec knip

Notes: eslint takes no Markdown. Integration tests start their own PostgreSQL container (never the development database).
After a branch switch the next `pnpm exec` reinstalls the branch's kit pin by itself.

Kit tag: change the pins (`package.json`, `apps/server`, `apps/web`, `load`, and the `@<sha> # v…` pins in `.github/workflows/`: the SHA is the tag's commit, from
`git ls-remote --tags https://github.com/weudlll-cyber/seasonal-kit "refs/tags/vX.Y.Z^{}"`), then

    pnpm install --no-frozen-lockfile > reports/logs/install.log 2>&1
    git ls-remote --tags https://github.com/weudlll-cyber/seasonal-kit "refs/tags/v0.67.0"

Re-pin rule (2026-12-29): a kit round or a kit tag needs only the re-pin above, CI on the new head and the checks of what that
round touched. No Sweep, Played match or Browsers run, unless the round changes what they check.

## One browser spec

    SBR_E2E_BROWSER=chromium pnpm e2e:quiet e2e/<name>.spec.ts --output=reports/logs/pw-out > reports/logs/<name>.log 2>&1

Only when the change touches what the spec checks. Starts and drops its own test server (3901, 5392, `sbr_e2e`); needs the dev
compose services:

    docker compose --env-file ops/.env.dev.example -f ops/compose.dev.yml up -d

Timing specs are the serial list in `e2e/playwright.config.ts`. If the test server does not come up, start it by hand
(`pnpm test-server > reports/logs/test-server.log 2>&1`) and ask `http://127.0.0.1:3901/readyz`.

## The preview (the production frame)

    pnpm preview
    SBR_PREVIEW_PROD=1 SBR_PREVIEW_DB=sbr_preview2 pnpm preview > reports/logs/preview.log 2>&1
    pnpm preview-matches
    node e2e/buildCommit.mjs http://127.0.0.1:4491/games/bingo/
    pnpm --filter @sbr/web exec vite build --mode development

Address `http://127.0.0.1:4491/preview/`; the game `http://127.0.0.1:4491/games/bingo/` (`#/host/<CODE>`, `#/match/<CODE>`,
`#/quicktest`, `#/admin`). Sign in as 1001 (admin), 1002 (host and tester), 1003 (member): `/login?next=%2Fgames%2Fbingo%2Fauth%2Fwebsite&as=<id>`.
The badge command exits 1 when the server's commit is not the working tree's: stop there. Stop only what you started:
`netstat -ano -p tcp` (German output, "ABHÖREN") shows the pids on 4491 and 3903, then `taskkill //F //T //PID <pid>`. Drop the
database: `docker exec sbr-dev-postgres-1 dropdb -U sbr --force sbr_preview`. A match is aborted, never deleted
(`POST /matches/<code>/abort`).

## The owner's view and the played match

    gh workflow run play.yml --ref <branch>

The played match runs on GitHub (10 to 20 minutes) in both modes from one dispatch: the jobs `play (standalone) / played match
(part i/4)` and `play (website) / played match (part i/4)` (`SBR_PLAY_MODE`, docs/concepts/played-match.md "The two modes"). Its pictures, `index.html`, `summary.md` and `compare.md` (NEW / GONE /
STAYED) are the run's artifact; a NEW finding fails the run. What it proves: docs/concepts/played-match.md. The owner's view
(`pnpm e2e:preview -g "owner view: <scenario>$"`, scenarios `royale`, `royale-watched`, `royale-timed`, `classic-timed`,
`classic`; a royale about 16 minutes) runs on GitHub: "Heavy specs" below.

## The screen bench

    gh workflow run browsers.yml --ref <branch> -f what=bench

Five jobs, one for each way a match is seen (the waiting room, the cancelled page, the arena and a spectator's arena, the arena
between two rounds, the final result). Each plays its own match, reads the screen from the live page as the played match's
recorder does, draws it again from the recording on the bench page (`apps/web/bench.html`, dev server only) and takes both in
1279x663@1.5 and 412x915@2.625: the two pictures must be the same bytes, with no tolerance. A restart repeats one job
(`gh run rerun <id> --failed`). The artifact `bench-proof-<n>` holds `<screen>/live-*.png`, `bench-*.png`, the recording and
`take.json`. Results of 2027-01-01 and the open findings: BACKLOG "The screen bench". What it records: docs/concepts/played-match.md.

## The baseline

    gh workflow run browsers.yml --ref <branch> -f what=baseline

The bench's pictures of every screen it has a recording for (`apps/web/src/bench/recordings/<screen>.json`, checked-in data; a
unit test reads that each is valid and that the set is the set of mounts), in 1279x663@1.5, 1280x630@1.5, 1920x1200 and
412x915@2.625, light and dark, at a root font of 16 and of 32 px: `e2e/benchBaseline.spec.ts`, two jobs (one for each text size),
no match played, about 10 minutes each. The artifacts `baseline-16px` and `baseline-32px` are kept for 90 days. Compare a later
run with an earlier one (the kit's `compareTakes`; it writes `verdict.md` and the changed pictures side by side):

    gh run download <old run id> -n baseline-16px -D <folder>/old-16
    gh run download <new run id> -n baseline-16px -D <folder>/new-16
    pnpm baseline-compare <folder>/old-16 <folder>/new-16 <folder>/compare-16

The same for `baseline-32px`. A screen is added by checking in a recording of it (the proof writes one, `SBR_BENCH_OUT`) and a
mount (`apps/web/src/bench/mounts.tsx`). A re-check of one screen on this PC: `SBR_BASELINE=1 SBR_BASELINE_SCREENS=<name>
SBR_BASELINE_OUT=<folder>` with `pnpm exec playwright test -c e2e/playwright.config.ts benchBaseline --project chromium`; a
screen at eight pictures takes more than 5 minutes there, so it is a check of last resort.

## Review pictures and compare

    pnpm review-pictures --kit <kit folder or .tgz> --screens <names|all> --windows <a,b,c> --out <folder> --port <port>
    pnpm exec sk-compare --game bingo --build "pnpm build" --base origin/master --run "pnpm compare e2e/acceptance/compareScreens.spec.ts" --root <folder>
    pnpm exec sk-compare --clean bingo --root <folder>

A picture set over several windows takes longer than 5 minutes: it is not run on the owner's PC ("Heavy specs" below).
Windows: `a` 1280x630@1.5, `b` 1279x663@1.5, `c` 390x844. Screens: `waiting_room`, `lobby`, `player_round`, `host_running`,
`phone_standings`, `spectator_round`, `between_rounds`, `cut_card`, `result_player`, `result_watcher`, `result_host`. Run in a fresh
clone, never in the checkout the owner works in; ports other than 4491 and 3903; the dev compose PostgreSQL must run.

## Heavy specs (owner view and review pictures)

    gh workflow run browsers.yml --ref <branch> -f what=heavy

One input of the Browsers workflow, six jobs side by side: `owner view (<scenario>)` for each of the five scenarios of
`e2e/ownerView.spec.ts` (`royale`, `royale-watched`, `royale-timed`, `classic-timed`, `classic`), each starting `pnpm preview` in the
job (the game in website mode behind the kit's stand-in, on the job's PostgreSQL) and running `pnpm e2e:preview -g "owner view: <scenario>$"`
(artifact `owner-view-<scenario>`: `reports/logs/owner-view-<scenario>.log` and the preview's log); and `review pictures`, which is
`pnpm review-pictures --screens all --windows a,b,c` with the installed kit (artifact `review-pictures`: `<screen>_<window>.png`).
A restart repeats one job (`gh run rerun <id> --failed`). Nothing of this runs on a schedule or in the suite.

## The sweep

    gh workflow run sweep.yml --ref <branch>
    gh workflow run sweep.yml --ref <branch> -f checks=probe,floors,axe -f screens=<names>

What it looks at: every screen of the audit (`e2e/acceptance/fitAudit.spec.ts`, an acceptance spec: it needs
`SBR_ACCEPTANCE=1`; `pnpm sweep` sets it) with the kit's `sweep`, at the kit's default walk (1920x950, 1280x720, 1024x600,
390x844, 320x568 at a root font of 16 and 32 px in light; 1280x720 and 390x844 at 16 px in dark) and Bingo's edges: 1278x629
(the owner's window) and the kit's switch points 899x600, 1280x759 and 1599x950. Findings of Bingo's own: text under 14 px,
covered text, and on a screen meant to fit a page or game area that scrolls. Floors: the standings' first 3 rows whole on the
desktop sizes, the spectator's four cards whole at 1280x720 and 1278x629, the docked result's first 3 places and the own row.
On GitHub the workflow runs in three parts side by side (`SK_SWEEP_SHARD`); the job `summary` merges them. Findings go to
`reports/logs/<SBR_FIT_TAG>-kit-sweep.log`. `SBR_SCAN=1` (`e2e/acceptance/scrollScan.ts`) lists every box whose content is
higher than itself by more than 1 px at 1278x629, 1280x720 and 1024x600. What the owner accepted:
docs/concepts/arena-look.md "What the owner accepted in the sweep".

At a pixel ratio of 1.5 add `SBR_SWEEP_DPR=1.5 SBR_SWEEP_SIZES=1280x630,1279x663 SBR_FIT_TAG=dpr`. A size or spacing fix re-checks
`probe,floors,axe`; a colour fix `contrast` only. Fixed data: `e2e/acceptance/hardestData.ts`.

## On GitHub

    gh pr checks <n> --watch > reports/logs/pr-<n>.log 2>&1
    gh run list --branch <branch> --limit 3
    gh run watch <run id> --exit-status > reports/logs/watch-<run id>.log 2>&1
    gh run view <run id> --log-failed > reports/logs/run-<run id>.log
    gh run list --event schedule --limit 30 --json workflowName,conclusion,createdAt,headSha,databaseId --jq ".[] | [.workflowName,.conclusion,.createdAt,.headSha[0:7],.databaseId] | @tsv"
    gh workflow run <file> --ref master

Nightly (UTC): CI 02:07, Browsers 02:30, Sweep 02:41, Played match 03:23, knip 03:37, CodeQL Monday 04:23. A schedule runs the
default branch's file. After a merge: `gh run list --branch master --limit 3`, then delete the branch on origin
(`git push origin --delete <branch>`) and locally (`git branch -d <branch>`). Master moved on: `git merge origin/master`, never a rebase.

## Ops and installer (Linux, GitHub or a Linux shell)

    bash ops/test/real-site.sh nginx master
    bash ops/test/real-site.sh caddy master
    pnpm exec vitest run apps/server/test/websiteRoute.integration.test.ts --reporter=dot > reports/logs/website-route.log 2>&1

The rehearsal needs privileged containers and about an hour per mode; `grep -E "FAIL|STOP"` its log (`reports/logs/real-<mode>.log`).

## Limits that were hit

Counted for the 7 days to 2027-01-01 (this PC: the session logs of 2026-12-25 to 2027-01-01; GitHub: the failed and cancelled runs of
2026-12-25 to 2026-12-31, job logs read). Today's state: what each is now.

| What ran                                                                                                                                                                                                   | Limit                                                 | Normal time                                                                         | How often                                                                                                                                                                 | What it is now                                                                                                                                                                          |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------- | ----------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Sweep part 3/3 on GitHub (run 52665119322, nightly of 2026-12-30): the website-mode audit stood in "the menu look" (`e2e/acceptance/fitAudit.spec.ts`, test after "a guest in website mode")               | job limit 240 min                                     | a part takes 50 to 55 min                                                           | once                                                                                                                                                                      | Cause fixed in a4f1436 (the sweep opens the menu through `e2e/menu.ts`); the job limit is now 150 min (`sweep.yml`); a part restarts alone (`gh run rerun <id> --failed`)               |
| Browsers, webkit-mobile (run 52665109656): `e2e/hostNav.spec.ts:130` waited the default 5 s for the arena that came after 5.3 s                                                                            | expect 5 s                                            | a view of the arena 1 to 3 s                                                        | once                                                                                                                                                                      | 20 s as at the spec's other three waits (19dad6d)                                                                                                                                       |
| Bench proof, the final result, on this PC (this window): `fillAndStart(host, 60)` in `e2e/realGame.ts` waited 20 s for 60 bots, 58 had joined (the bots join one after the other in `engine.fillWithBots`) | expect 20 s                                           | at most 0.33 s a bot                                                                | once                                                                                                                                                                      | the wait is 1 s a bot, at least 20 s (three times the normal)                                                                                                                           |
| `apps/server/test/authzMatrix.integration.test.ts`, "lets through exactly the callers each route allows"                                                                                                   | test 120 s                                            | 74 s alone, 112 s in another run on this PC, over 120 s in a five-file parallel run | once on 2026-12-30 (timed out in a five-file parallel run), and 112 s of 120 s when timed again on 2027-01-01                                                             | one test for each route (78 tests, a few seconds each, the default limit); a failure names its route and a re-run with `-t "<method> <path>"` repeats only that route                   |
| The preview stand (`pnpm preview`, `e2e/previewStart.mjs`, `previewGame.mjs`): children that stayed listening on 3903 and 4491 after the stand was stopped                                                 | no limit; the stop ended only the shell of each child | n/a                                                                                 | 23 `taskkill` of left-over servers and 9 task stops in the logs of 2026-12-27 to 2027-01-01                                                                               | `stopTree` (`e2e/previewConfig.mjs`) ends each child with its tree (`taskkill /T`) on Ctrl+C and on a signal; a process killed hard cannot run it: find the pids as under "The preview" |
| A foreground command longer than the tool's wait (`sleep 540`, `gh run watch`, a proof script)                                                                                                             | the tool's wait (2 to 10 min)                         | n/a                                                                                 | 91 commands went on in the background, 4 were ended by the limit (a 400 s script on 2026-12-27, a 90 s `rg` and a 60 s script on 2026-12-28, a 400 s probe on 2026-12-29) | a run over 5 minutes is a GitHub workflow now (see the top); waiting is `gh run watch <id> --exit-status` in the background, read at once when it ends                                  |
| Unit tests on this PC with many files at once (`vitest run apps/web/src/host`): `Failed to start forks worker` / `Timeout waiting for worker to respond`                                                   | worker start 60 s                                     | 25 to 34 s a file to start (jsdom is 60 % of it)                                    | once on 2027-01-01 (9 files failed to start; `--maxWorkers=2` left 1)                                                                                                     | run the touched files with `--maxWorkers=2`; `isolate: false` would shorten the start but shares module state between tests, so it is a question for the owner (BACKLOG)                |
| CI on a branch, cancelled by the next push (`concurrency`): 14 runs on 2026-12-29 and 2026-12-30 (13 on `chore/kit-0.69.0`, 1 on `renovate/seasonal-kit`)                                                  | n/a                                                   | about 27 to 30 min for a full run (e2e longest)                                     | 14 restarts in 7 days                                                                                                                                                     | stays: a push replaces the run by design; a run that is cancelled is not a fault. A docs-only push runs only the short `docs` job                                                       |
| CI and Browsers jobs without a limit of their own (GitHub's 6 h)                                                                                                                                           | 6 h                                                   | 1 to 25 min                                                                         | none hit                                                                                                                                                                  | each job has a limit of 2 to 3 times its normal time (`ci.yml`, `browsers.yml`)                                                                                                         |

Not limits, counted so they are not taken for them: the Sweep's `fitAudit.spec.ts` "the sweep found nothing" (4 runs: findings,
not a wait), `maintenance.spec.ts:90` (2 CI runs: a strict-mode selector, `getByText` found two elements), the `ws` advisory
(1 run, fixed by #158), 4 `verify` runs on renovate branches that ended in under a minute.

Still hitting a limit, and why: the bench proof's arena and spectator pictures at 1279x663@1.5 differ from the live ones in the
brand emblem's box (the kit's capture resamples it, BACKLOG). That is not a wait that a limit would help. The recap carousel of
"between two rounds" turns by a timer on the live page (`game/Interlude.tsx`, `useCardSequence`); the recording carries the card
on show and the bench rests on it (`bench/restingCard.ts`), so that proof runs like the others.
