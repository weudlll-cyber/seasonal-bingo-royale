# How to check Seasonal Bingo Royale

Commands only. What runs where, and the rules behind it: the kit's HANDBOOK "How we check" (`../seasonal-kit/docs/HANDBOOK.md`).
Long output goes to `reports/logs/` (git-ignored); read only the failing part. When a check had to be searched for, write the
way that worked here in the same commit.

Ports: `pnpm dev` 3900 / 5390; browser tests 3901 / 5392 (database `sbr_e2e`); PostgreSQL 5490; Mailpit 1090 / 8490; preview 4491
and game 3903 (database `sbr_preview`); pictures `C:\Users\<you>\sbr-review\play-latest\`. Never another game's port or folder.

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

    pnpm e2e:preview -g "owner view: royale$" > reports/logs/ov-royale.log 2>&1
    pnpm play > reports/logs/play.log 2>&1

Scenarios: `royale`, `royale-watched`, `royale-timed`, `classic-timed`, `classic`; a royale takes about 16 minutes; never two at
once. `pnpm play` (10 to 20 minutes) writes `index.html`, `summary.md`, `compare.md` (NEW / GONE / STAYED) to the pictures folder;
a NEW finding fails the run. What it proves: docs/concepts/played-match.md.

## The screen bench

    SBR_BENCH=1 SBR_BENCH_OUT=<folder> pnpm exec playwright test -c e2e/playwright.config.ts benchProof --project chromium

Plays a match, reads the arena (after three draws) and the final result from the live page as the played match's recorder does,
and draws each again from the recording on the bench page (`apps/web/bench.html`, dev server only), in 1279x663@1.5 and
412x915@2.625. The two pictures of a screen must be the same bytes. About 12 minutes; the test server on 3901 and 5392; the
folder gets `<screen>/live-*.png`, `bench-*.png`, `result.json`, `take.json`. What it records: docs/concepts/played-match.md.

## Review pictures and compare

    pnpm review-pictures --kit <kit folder or .tgz> --screens <names|all> --windows <a,b,c> --out <folder> --port <port>
    pnpm exec sk-compare --game bingo --build "pnpm build" --base origin/master --run "pnpm compare e2e/acceptance/compareScreens.spec.ts" --root <folder>
    pnpm exec sk-compare --clean bingo --root <folder>

Windows: `a` 1280x630@1.5, `b` 1279x663@1.5, `c` 390x844. Screens: `waiting_room`, `lobby`, `player_round`, `host_running`,
`phone_standings`, `spectator_round`, `between_rounds`, `cut_card`, `result_player`, `result_watcher`, `result_host`. Run in a fresh
clone, never in the checkout the owner works in; ports other than 4491 and 3903; the dev compose PostgreSQL must run.

## The sweep

    gh workflow run sweep.yml --ref <branch>
    gh workflow run sweep.yml --ref <branch> -f checks=probe,floors,axe -f screens=<names>
    SBR_SWEEP_SCREENS=<names> SBR_SWEEP_SIZES=<WxH,…> SBR_SWEEP_FONTS=16 SBR_SWEEP_CHECKS=probe,floors,axe pnpm sweep --reporter=dot > reports/logs/sweep.log 2>&1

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
