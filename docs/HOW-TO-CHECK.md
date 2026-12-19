# How to check Seasonal Bingo Royale

The exact command for every check and helper this repository uses, so a session does not have to work them
out (owner decision of 2026-12-09; the kit's own sheet is `docs/HOW-TO-CHECK.md` in the kit). **Read this
sheet before the first check of every task.** Whenever a check had to be searched, guessed or retried, write
the way that worked into this sheet in the same commit. A run that searches for something this sheet already
answers shows a defect of the sheet: fix the sheet.

What runs where is CLAUDE.md "Check tiers": locally only the first group below; the full checks run on
GitHub. Every command is one command: no `&&`, `||`, `;` or pipe (the command guard blocks them, CLAUDE.md
"Command guard"). Long output goes to a file under `reports/logs/` (git-ignored) with
`> reports/logs/<name>.log 2>&1`, and only its failing part is read (Grep the file, or its tail).

Each entry: the command; **when** to use it; what it **touches** (database, port); rough **time**; where the
**output** goes and how to read a **failure**; and its status: "verified <date>" (run as written that day on
the owner's Windows PC, Git Bash) or "not yet verified". Fixed ports: `pnpm dev` 3900 and 5390, browser tests
3901 and 5392, PostgreSQL 5490, Mailpit 1090 and 8490, the preview 4491 and 3903 (docs/spec/08-devops-architecture.md §1.1).

## Every change, locally

**Lint the touched files**

    pnpm exec eslint <files> --max-warnings 0

When: every change to `.ts`, `.tsx`, `.mjs`. Touches: nothing. Time: seconds. Output: silent when clean; a
failure names file:line and the rule (file ≤ 300 lines, function ≤ 60, complexity ≤ 12 are rules here too).
Never give it a Markdown file: it answers "File ignored because no matching configuration was supplied" and
exits 1. Verified 2026-12-09.

**Format check of the touched files** (Markdown included)

    pnpm exec prettier --check <files>

Touches: nothing. Time: seconds. Fix with `pnpm exec prettier --write <files>` (the pre-commit hook, lefthook,
formats staged files the same way and prints "unchanged" for a clean one). Verified 2026-12-09.

**Typecheck of one package** (the whole `pnpm typecheck` runs the root, `e2e`, `ops/test` and every package)

    pnpm exec tsc --noEmit -p apps/web
    pnpm exec tsc --noEmit -p e2e/tsconfig.json
    pnpm typecheck

When: every change to TypeScript; the first two for the touched package, the last when several are touched.
Touches: nothing. Time: about a minute for `apps/web`. Output: silent when clean; a failure is
`file(line,col): error TS…`. `apps/web` verified 2026-12-09; the other two not yet verified.

**Unit tests of one package or file**

    pnpm exec vitest run apps/web --reporter=dot > reports/logs/web-unit.log 2>&1
    pnpm exec vitest run apps/server/src/commandGuard.test.ts --reporter=dot

When: the test files of what changed (find them first: Glob `**/<name>*.test.*`). There is no per-package
script (`pnpm --filter @sbr/web test:quiet` does not exist). Touches: nothing; the server's `*.integration.test.ts`
files (in `apps/server/test/`) start PostgreSQL in a container (testcontainers) of their own, never the
development database. Time: one file 8 s (67 tests); all of `apps/web` about 4 min (to a file). Output: one dot
per test; a failure prints the test, the expected and the received value. One file verified 2026-12-09; the
`apps/web` run verified 2026-12-09 (kit v0.58.0 branch). `pnpm test:quiet` (everything) is for a hand-over, not a chain.

**Switching branches changes the kit.** After `git switch` to a branch with another `@seasonal/kit` pin, the
next `pnpm exec …` reinstalls it by itself (it prints the old and new version and "Lockfile is up to date");
nothing to do. Verified 2026-12-09.

**The dependency audit** (owner decision of 2026-12-01)

    pnpm audit --audit-level high

When: before a task's first push and after every red `security` job; fix what it reports in the same push
(lowest fixed version, lockfile only). Touches: nothing (asks the registry). Time: seconds. Output: "No known
vulnerabilities found" or the advisories. Not yet verified.

**Install a kit tag**: edit the four pins (`package.json`, `apps/server/package.json`, `apps/web/package.json`,
`load/package.json`), then

    pnpm install --no-frozen-lockfile > reports/logs/install.log 2>&1

The lockfile shows the commit the tag resolves to. The kit's notes (read only): `../seasonal-kit/CHANGELOG.md`
("Migration, per game") and `../seasonal-kit/docs/ADOPTION.md`. Verified 2026-12-09 (v0.58.0).

## Browser specs

**One spec in one browser**

    SBR_E2E_BROWSER=chromium pnpm e2e:quiet e2e/<name>.spec.ts --output=reports/logs/pw-out > reports/logs/<name>.log 2>&1

When: only when the change touches what that spec checks (`rg` the text, test id, route or event wording over
`e2e/` and `**/*.test.*`); never the whole suite locally. Touches: the test server on 3901 with the empty
database `sbr_e2e` on PostgreSQL 5490 and the client on 5392 (`e2e/testServer.ts`, `e2e/devStack.ts`); both
are started and thrown away by the run (`reuseExistingServer: false`), the development database is never used.
Needs the dev compose services up. Time: a spec 1–2 min; the seven layout specs about 13 min, `playColumns`
about 7, `playerFit` about 10. Output: the log; a failure prints the assertion and the spec line, its trace is
in the `--output` folder (`unzip -o -q <trace.zip> -d <folder>`; the trace holds no screenshots here: add a
temporary measurement to the assertion's message and revert it). The projects are `chromium`, `firefox`,
`webkit-mobile` and a `-timing` twin of each for the specs listed in `e2e/playwright.config.ts`. Verified 2026-12-09.
Naming a timing spec runs every other spec of the browser first (its project depends on them: four named specs ran 54
tests in 36 min, 2026-12-15); `--no-deps` should run the named specs alone (not yet verified).

**One journey to reproduce a CI failure**: the same command with the failing spec file and `-g "<test title>"`
after it; take the file and title from the red run's log (below). Fixed seeds are the specs' own. Not yet verified.

**The acceptance specs** (`e2e/acceptance/`) run only with `SBR_ACCEPTANCE=1`; `pnpm sweep` and `pnpm compare`
set it themselves.

**The test-rounds spec** runs in the preview, not here: `pnpm e2e:preview` (below).

## The local preview (the production frame)

Owner decision of 2026-12-06: a task that ends with "dev server on a branch" ends with the game behind
`sk-preview`; the report gives `http://127.0.0.1:4491/preview/`, not the bare port. The bare dev server
(`pnpm dev`, 5390) stays for tests.

**Start** (dev compose services must run; if not):

    docker compose --env-file ops/.env.dev.example -f ops/compose.dev.yml up -d
    pnpm preview

Touches: the database `sbr_preview` on 5490 (made when missing; never the development database), the client
build in development mode (`apps/web/dist`, so "Test a match" works), the game on 3903 (website mode, base path
`/games/bingo/`, placeholder secret in `e2e/previewConfig.mjs`) and the stand-in on 4491 (`--testers-only`,
"Coming soon" on). The game comes up a short while after the stand-in. A second `pnpm preview:game-website`
fails with EADDRINUSE (the game is already there). It runs until stopped, so start it in the background and
check within minutes that both ports answer. Verified 2026-12-09.

**Bingo's own ports and folder** (owner decision of 2026-12-14: no collisions with other games' sessions on
this PC): the preview 4491, the game port 3903 (preview and played match), the played match's pictures
`C:\Users\<you>\sbr-review\play-latest\`. Never another game's port or folder; a port held by someone else is left
alone. An own database for a held preview: `SBR_PREVIEW_DB=sbr_preview2`.

**A preview that serves the production build** (the way to judge a draw's smoothness; the development
build is slower and noisier): put `SBR_PREVIEW_PROD=1` in front of the same command
(`e2e/previewStart.mjs` then runs `vite build` as the image does; "Test a match" is not in that client).
The game reads `apps/web/dist` per request, so a later `pnpm --filter @sbr/web exec vite build` is served
without a restart. Stopping the background task leaves the stand-in and the game running: stop them by
the pids `netstat -ano -p tcp` shows for 4491 and 3903 (`taskkill //PID <pid> //F`), never others. Frame
times of a draw: `reports/logs/draw.ts` style script (rAF intervals, `longtask`, fit attribute writes
through a `MutationObserver` on `[data-sk-fit-scale]`), run without reduced motion: the owner-view helpers
open their windows with `reducedMotion: 'reduce'`, which switches the draw animation off. Verified 2026-12-12.

**Who is who** (sign in with `http://127.0.0.1:4491/login?next=%2Fgames%2Fbingo%2Fauth%2Fwebsite&as=<id>`):
1001 "Preview Admin" (admin area at `#/admin`), 1002 "Preview Tester" (may host and may test), 1003 "Preview
Member" (plain). The bar above the game switches the member and "Coming soon" without a restart; each browser
context keeps its own member. The stand-in gives the roles (`--member "Preview Admin:admin"`, `"Preview
Tester:member:host+tester"`, `e2e/previewStart.mjs`), so nothing is set in the throwaway database: to host
and to see the admin area, sign in as 1001; as 1002 the tester hosts but has no admin area. Not yet verified
beyond what `e2e/testRoundsPreview.spec.ts` does with the three.

**Addresses** (hash routes, after `http://127.0.0.1:4491/games/bingo/`): `#/host/<CODE>` the host console,
`#/match/<CODE>` the player's screen, `#/quicktest` "Test a match" (development build only), `#/admin` the admin
area. The client has no build badge of its own; tell a stale build by the time of `apps/web/dist/index.html`
(`ls -l apps/web/dist/index.html`). Not yet verified.

**Matches to look at**

    pnpm preview-matches

Two matches with 19 bots held between rounds ("Preview: you play", "Preview: you watch"; docs/operator-guide.md
§8b), a few minutes; it prints their addresses; abort the old ones in their consoles (a match is never
deleted). `pnpm e2e:preview` plays the test-rounds journey against a running preview (starts nothing, leaves
"Coming soon" on). A match through the API (`devTools: true`, `/bots`, `/start`, `/draw-next`): see
`playShortRound` in `e2e/testRoundsPreview.spec.ts`. Not yet verified.

**Stop**: Ctrl+C in its terminal; a background start leaves children (tsx, vite, `pnpm`). Stop only what this
run started: find the PIDs listening on 4491 and 3903 (the output is German, "ABHÖREN")

    netstat -ano -p tcp

then `taskkill //F //T //PID <pid>` for each. Check both ports are free again. Verified 2026-12-09.

**Drop its database** afterwards:

    docker exec sbr-dev-postgres-1 dropdb -U sbr --force sbr_preview

Not yet verified (CONTRIBUTING.md "Look at website mode locally" gives it).

**A client change in a running preview** needs no restart: rebuild the client in development mode and reload the
page: `pnpm --filter @sbr/web exec vite build --mode development` (about 1 s). Verified 2026-12-09.

**Reading the fit** of a match screen: in the page, `document.querySelector('.arena').dataset.skFitScale` is the
kit's scale (0.6 to 1.5), the box of `#root > .shell-main > .arena` its root box. Under the chat strip, take the
sizes 1278x629, 1280x720, 1366x768, 1920x950 and 1915x1008. The screens: a round (player, spectator, player out),
between rounds, the final result, the host console. Verified 2026-12-09.

**A match to look at without a spec** (a script in the scratchpad, not in the repository): sign in as 1002 and 1001
with `ctx.request`, `POST /matches` with `devTools: true`, `/bots` (`upTo: 12`), `/start` and, in the fast profile
(`testProfile: 'fast'`), the rounds run short (about 8 minutes to a final result; the full profile about 26). The
preview does not start a match by its start time: call `/start` yourself. A page that sat in the waiting room
before `/start` must load the match address again. Abort what you made: `POST /matches/<code>/abort`
(a match is never deleted). Verified 2026-12-09.

## The owner's view (nothing scrolls, nothing is cut)

Owner decision of 2026-12-10 (docs/concepts/arena-look.md "The scroll rule of 2026-12-10"): every screen of a
match is checked the way the owner sees it, with bots, before it is called done. The check is
`e2e/acceptance/noScroll.ts` (a box that scrolls and is no declared ranked list, the page, a text or control an
ancestor clips, a half row or a heading under "More below"), driven by `e2e/ownerView.spec.ts` through
complete matches.

**Run** (the preview must run, "Coming soon" is switched off for the run and on again after it; it starts
nothing and needs the dev compose services):

    pnpm e2e:preview -g "owner view: royale$" > reports/logs/ov-royale.log 2>&1

The scenarios are `royale`, `royale-watched` (the host is 1002, the spectator 1001), `royale-timed`,
`classic-timed` and `classic` (host draws / timed draws, royale / classic). Each plays a fast-profile match
(12 bots) from the lobby through the waiting room, every round running (four numbers drawn) and between
rounds (every card of the recap, Previous and Next), to the final result, and looks at every phase as the host,
the player who stays in, and the player out or the spectator, in 6 windows: 1280x630 and 1279x663 in the preview
page with its bar at a pixel ratio of 1.5 (the owner's Windows 150 %), 1024x600, 1280x720, 1366x768 and
1920x950 without the bar, light, default font. The game is loaded again at each window's size (a resize
alone leaves the kit's fit as it was: Kit finding in docs/MORNING.md). **A royale scenario takes about 16
minutes** (about 80 s per phase and role set); a classic one less. Never run two at once (they share the three
members and "Coming soon").

**Pictures of every phase** (for the plan chat) come from the same run: `SBR_SHOTS_DIR=<folder>` takes, in each
window and after its checks (taken before them, a picture once met a fit left at 0.98), one picture per phase,
role and window as `<folder>/<phase>/<phase>-<role>-<w>x<h>[-at150]-light.png` (the bar windows, 1024x600 and
1920x950) and the player at a 32 px root font (`...-32px-light.png`, 1280x720; the font is put back afterwards).
The lobby is the same page for every role, so its pictures of one size are the same file three times. Check a
folder with a hash of every file: no two pictures of different phases or sizes may be the same bytes.

**Read it** while it runs: `reports/logs/owner-view-<scenario>.progress` has a line per step,
`owner-view-<scenario>.log` the findings of each phase as `phase | role | window | [recap card] | finding`
(empty at the end is a pass; nothing is counted apart any more). After the findings of a window comes a line
`trace fit=… root=… main=… kids[…] parts… imgLoading fonts anims` (`diagnose` in `e2e/ownerViewPages.ts`: the
kit's fit, the boxes it measures, the parts mounted together, pictures, fonts and animations still running),
which says what the page was doing when a scroll showed. A finding reads `[testid] scrolls
H/W` (a box that scrolls by that many px), `<tag> "<text>" clipped by <class>`, `half row: …`. The list reporter
prints only at the end, so read the files. Before trusting a run, look at one picture: the bar is on top and
the window is the size it says (`page.screenshot` of the preview page at 1280x630, pixel ratio 1.5 gives
1920x945).

**One screen, quickly**: hold a match in the phase (the scratchpad scripts of 2026-12-10 did it with the
drivers of `e2e/ownerViewDrive.ts`: `makeMatch`, `start`, `playRound`, `nextRound`; wait about 10 s after
`start`, its countdown) and run `checkPhase` from `e2e/ownerViewPages.ts` for the role. A client change needs
no restart: rebuild (`pnpm --filter @sbr/web exec vite build --mode development`, with `NODE_ENV=development`
in the environment) and run the check again.

**Things that cost time** (written down so nobody searches again): a stopped Playwright run leaves its
child `node` process (and the matches it made, running) behind: find the PIDs whose command line holds
`preview.config.ts` and `taskkill //PID <pid> //F //T`, then abort the matches (`POST /matches/<code>/abort`;
never delete). Git Bash turns an argument that starts with `#/` into a path: pass a route as `match/CODE` and
add the `#/` in the script. Code that runs in the page (`page.evaluate`) is compiled by tsx with `keepNames`,
which puts a `__name` helper into it: a debugging runner outside Playwright's own transform must define
`globalThis.__name = (f) => f` in the page (an init script, so it survives a reload). A `MutationObserver` on
a list that appends a probe to the same list observes itself and freezes the page: probes go in the column,
or the observer's records are taken after each run.

**The test server does not come up** ("Timed out waiting … from config.webServer" after its `[ELIFECYCLE]`
line, with no error of its own): on a PC busy with other projects a start takes over three minutes (the limit is
seven, `e2e/testServers.ts`). To see why it ends, start it by hand, `pnpm test-server > reports/logs/test-server.log 2>&1`
in the background, and ask `http://127.0.0.1:3901/readyz` until it answers 200. Stop it before the next run (the
suite never takes a server that is already running): stopping the task leaves two `node` processes whose command
lines hold `testServer.ts`; stop those by their ids, never others. Verified 2026-12-14.

**The standalone dev server**: `pnpm dev` (3900 and 5390; the owner's development database). Not for tests.

**The admin app** needs an admin: in the preview 1001; standalone, `docs/operator-guide.md` §4 (first admin).

## On GitHub

**Tiers**: CLAUDE.md "Check tiers". A pull request runs `verify`, the browser specs of what changed
(`e2e/changedSpecs.ts`), `security`, the kit's scan and CodeQL; the whole browser suite, the image scan, the
sweep and knip run nightly. **Docs-only detection**: job `changes` in `.github/workflows/ci.yml` (the kit's
`changes.yml`); Markdown at the root, `docs/**`, `reports/**` and `.github/**/*.md` are docs, except
`docs/PRIVACY-DATA.md` (`not-docs`, a test reads it). A docs-only change runs `docs` (prettier of the changed
files and the lychee link check of every `*.md`, offline, so a link to a missing file is red) and `security`;
the other jobs report as skipped.

**Waiting for a pull request's checks** (once at the end and before every merge, never between pieces)

    gh pr checks <n> --watch > reports/logs/pr-<n>.log 2>&1

Right after the first push it can say "no checks reported" (exit 1): run it once more. Exit 0 when green.
Redirect it to the file: unredirected it prints the whole table again at every refresh (about 150 lines for
a docs-only change). Verified 2026-12-09 (PR #102: the first call reported nothing, the second ended green in 2 min).

**Waiting for one run** (needs the full 40-character SHA when found by commit; a short one finds no runs)

    gh run list --branch <branch> --limit 3
    gh run watch <run id> --exit-status > reports/logs/watch-<run id>.log 2>&1

`gh run list` verified 2026-12-09; the watch not yet verified in this sheet (used in earlier tasks).

**Reading only the failing part of a red run**

    gh run view <run id> --log-failed > reports/logs/run-<run id>.log

Then Grep the file for `FAIL`, `Error`, `the sweep found` or read its tail; never the whole log. Not yet verified.

**After a merge**: `gh run list --branch master --limit 3`; the merge commit's CI and CodeQL must be green
before the next merge and before the final report; then delete the branch on origin
(`git push origin --delete <branch>`) and locally (`git branch -d <branch>`). Not yet verified.

**Waiting for a log line** under the command guard: it refuses `until …; do` loops, so a small node script
(read the file every second, print the line that matches, stop after a limit) in the scratchpad does the
waiting, one blocking call. **Master moved on while the branch ran**: `git merge origin/master` into the work
branch (never a rebase); in a Markdown table both rows of a conflict stay. Verified 2026-12-09.

**A new assertion must fail once** before its fix: set the fix aside with `git stash push -- <file>`, run the one spec,
read the failing lines with `rg -n "Error:|^    \+ " <log>`, then `git stash pop`. **Is a kit tag out?**
`git -C ../seasonal-kit ls-remote --tags origin v0.59.0` (read only; no output means no tag). Verified 2026-12-09.

## The nightly runs

Owner rule of 2026-12-15 (CLAUDE.md "Nightly runs are current, and every order starts with them"): look here first
in every order.

| Workflow (file)           | When (UTC)   | What                                                                  | Kit version named in the file |
| ------------------------- | ------------ | --------------------------------------------------------------------- | ----------------------------- |
| CI (`ci.yml`)             | daily 02:07  | `changes`, `security`, the kit's `scan`, the image                    | `changes.yml`, `scan.yml`     |
| Browsers (`browsers.yml`) | daily 02:30  | the whole suite: firefox, webkit-mobile, chromium (2 shards + timing) | none                          |
| Sweep (`sweep.yml`)       | daily 02:41  | the layout sweep in three parts and its summary                       | none                          |
| Played match (`play.yml`) | daily 03:23  | the demo match in the nightly windows, four parts                     | `play.yml`                    |
| knip (`knip.yml`)         | daily 03:37  | unused code, report only                                              | none                          |
| CodeQL (`codeql.yml`)     | Monday 04:23 | code scanning                                                         | none                          |

    gh run list --event schedule --limit 30 --json workflowName,conclusion,createdAt,headSha,databaseId --jq ".[] | [.workflowName,.conclusion,.createdAt,.headSha[0:7],.databaseId] | @tsv"

One line per run; a workflow with no line for a night did not run (a schedule runs the default branch's file: a
workflow that is only on a work branch has no night). A red one: `gh run view <id> --log-failed > reports/logs/run-<id>.log`,
then Grep it. Run one by hand on master: `gh workflow run <file> --ref master`. The kit pins:
`rg "seasonal-kit/.github/workflows" .github/workflows` must show the same tag as `package.json`'s `@seasonal/kit`.

## Fixed and random data

Owner decisions of 2026-12-17 (CLAUDE.md): comparisons use fixed, hardest data; one random case per game a night; a
nightly run within about one hour.

| Run          | Fixed data                                                                                                                                                        | Left to chance                          |
| ------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------- |
| Sweep        | titles of 60 letters and member names of 24 (`e2e/acceptance/hardestData.ts`); 16 to 20 players; the drawn numbers (`SBR_DEV_SEED`, set by `e2e/sweep.config.ts`) | the cards (they follow the account ids) |
| Played match | the demo match: 29 players, names of 24 letters (`apps/server/src/dev/demoMatch.ts`)                                                                              | the draws: the night's random case      |
| Browsers     | fixed quick-test seeds (CLAUDE.md "Where a check may look and write")                                                                                             | none                                    |

A case the played match finds is added to the fixed data (`hardestData.ts`, or a scene of its own), and the set stays
small. Nightly wall times on 2026-12-17: CI 2 min, Browsers 15 min, Sweep 53 min, Played match 11 min, knip 20 s.

## The sweep

Only to reproduce or to re-check; the full sweep is GitHub's (`.github/workflows/sweep.yml`: three parts by
`SK_SWEEP_SHARD=i/3`, nightly on master, about 30 min a part, job timeout 240 min).

**Full sweep on GitHub, on a branch**

    gh workflow run sweep.yml --ref <branch>

**Targeted re-check on GitHub** (inputs `checks`: a comma list of `probe`, `floors`, `axe`, `contrast`; `screens`:
full screen names)

    gh workflow run sweep.yml --ref <branch> -f checks=probe,floors,axe -f screens=<names>

Read a red run with `gh run view <id> --log-failed > reports/logs/<name>.log`, then the lines after "the sweep
found". A size or spacing fix re-checks `probe,floors,axe` (Bingo's own text rules ride on the axe step); a
colour fix `contrast` only (docs/concepts/fit-audit.md "A narrowed re-check"). Not yet verified in this sheet.

**A narrowed local sweep** (about 22 min for six screens; own test server and database)

    SBR_SWEEP_SCREENS=<names> SBR_SWEEP_SIZES=<WxH,…> SBR_SWEEP_FONTS=16 SBR_SWEEP_CHECKS=probe,floors,axe pnpm sweep --reporter=dot > reports/logs/<name>.log 2>&1

**At a pixel ratio of 1.5** (the owner's Windows 150 % windows, the kit's must-fit 1280x630 and 1279x663): add `SBR_SWEEP_DPR=1.5 SBR_SWEEP_SIZES=1280x630,1279x663 SBR_SWEEP_FONTS=16 SBR_FIT_TAG=dpr`; the GitHub sweep runs it as the second step of every part **only in the nightly run and in a full run started with `-f windows150=true`** (the one full sweep at the end of a large rebuild or adoption; owner decision of 2026-12-10, every game): never on a push or a pull request, no other sizes scanned (about 24 min for one screen locally, the audit's matches included). Verified 2026-12-10.

To see what a finding's page looked like, a temporary spec in `e2e/acceptance/` can hand the kit its own `open`
step: `kitLooks(page, '<screen>', dump)` calls `dump` at every look, where it prints the boxes' rects
(`SBR_ACCEPTANCE=1 SBR_E2E_BROWSER=chromium pnpm e2e <spec> --reporter=line`, one screen about 1 minute).
One screen at one size and the 32 px font (2026-12-15): `SBR_SWEEP_SCREENS=<screen> SBR_SWEEP_SIZES=1920x950 SBR_SWEEP_FONTS=32 SBR_SWEEP_CHECKS=axe pnpm sweep --reporter=dot > reports/logs/<name>.log 2>&1`; the filter narrows the sweep's
screens only, the other 8 tests of `fitAudit.spec.ts` run too, so it still takes about 22 minutes. Waiting for a long
background run: `node -e "setTimeout(()=>{},540000)"` in one call (the command guard refuses `until ...; do` loops).
One part of the full run: `SK_SWEEP_SHARD=1/3 pnpm sweep`. Touches: 3901, 5392, `sbr_e2e`. Verified 2026-12-09.

## The build badge

Before a measurement on a running preview, read which commit it serves (the `sk-build` tag of its page, written
into every client by the kit's `buildStamp`):

    node e2e/buildCommit.mjs http://127.0.0.1:4491/games/bingo/

It prints the server's game and commit and the working tree's, and exits 1 when they differ: stop there. sk-play and
sk-compare read it themselves before they measure. The badge says nothing of uncommitted changes; the command does.

The kit reads Bingo's game, port and folder from `seasonalKit` in `package.json` (kit v0.63.2): `port` is the
client under test (5392, what the played match opens). `previewPort` (4491) and `gamePort` (3903) beside them are
Bingo's own keys, written there only; `e2e/ownPorts.mjs` hands them to the scripts, and `pnpm preview` passes the
first to `sk-preview --port`.

## The played match

What it proves and what Bingo provides: [concepts/played-match.md](concepts/played-match.md). The check for a change
that can alter a screen; nightly on master by `play.yml`.

**The run** (every role in the three day windows, animations on; ten to twenty minutes; the script watches for up to
25, past the kit's 15):

    pnpm play > reports/logs/play.log 2>&1

The pictures go to `sbr-review/play-latest` in the home folder (another one: `SK_PLAY_OUT`). Open `index.html` there:
findings first, then the pictures by phase, role and window; `summary.md` and `findings.json` beside it. Touches: the
throwaway database `sbr_e2e`, the ports 3903 and 5392 (both must be free: stop only your own processes), the folder
(only one sk-play made, or an empty one). Run it in the background and check within minutes that it goes on.

**Compared with the run before** (owner decision of 2026-12-13; the kit's own since v0.63.0): sk-play keeps the last
run of each branch in the folder's `history/`, writes `compare.md` (NEW, GONE, STAYED with role, window and match
time, and the counts by kind) and **fails the run where a finding is NEW**, after it has written its reports. A run
that ends with a `match` finding ("did not end", "never came") is not complete: its missing places prove nothing.

**Watch a demo match by hand** (runs by itself for about eight minutes):

    pnpm test-server > reports/logs/test-server.log 2>&1
    SBR_WEB_PORT=5392 SBR_API_PORT=3901 pnpm --filter @sbr/web dev > reports/logs/test-client.log 2>&1

Both in the background. Open `http://127.0.0.1:5392`, "Dev sign-in" as the host, "Test a match", **Start the demo
match**. Touches: the throwaway database `sbr_e2e` only. Stopping the two tasks leaves their child processes: stop
them by the pids `netstat -ano -p tcp` shows for 3901 and 5392 (`taskkill //PID <pid> //F`), never others.
The development preview (`pnpm preview` without `SBR_PREVIEW_PROD`) has the button too; not yet tried there.
Verified 2026-12-12 on the test server.

## sk-compare and review pictures

**sk-compare** (before/after pictures of a kit adoption, for the owner)

    pnpm exec sk-compare --game bingo --build "pnpm build" --base origin/master --run "pnpm compare e2e/acceptance/compareScreens.spec.ts" --root C:/Users/weudl/sbr-review/<name>/compare

`--run` must name the spec file (or give `--capture <files>`): without either the run is refused before anything
is cloned. Touches: a plain clone of `--base` under the temp folder (never a git worktree), the test server and
database of `pnpm compare` (3901, 5392, `sbr_e2e`), pictures in `--root` (default `C:\Users\<owner>\sbr-review\play-latest-compare\bingo\<kit
version>\`). Time: the build twice plus two capture runs, about 20 min. Output: the folder and the count of
changed screens. After the merge, delete the folder (only folders with the `.sk-compare` marker are deleted):

    pnpm exec sk-compare --clean bingo --root C:/Users/weudl/sbr-review/<name>/compare

Since kit v0.60.2 `sk-compare` takes four pictures per screen (1920x950, 390x844, and 1280x630 and 1279x663 at a pixel ratio of 1.5): the folder is twice as large and the run longer.

`sk-compare` builds with `pnpm build` into `apps/web/dist`, which the running preview serves too: afterwards rebuild the
development client (`pnpm --filter @sbr/web exec vite build --mode development`) or the preview loses "Test a match".

**Review pictures from matches that already stand** (a copy of `../sbr-showcase/review.mjs` in the scratchpad, only its
output folder, a 150 % step and a 32 px step for the player changed): its own full royale takes 45 minutes and stalls once
the player is out. **The 150 % step is its own browser context** (`browser.newContext({ viewport: { width: 1280, height: 630 },
deviceScaleFactor: 1.5, storageState })`, one per window, closed after the shots): the first version used
`Emulation.setDeviceMetricsOverride` (and `clear`) on the open page, which clashes with Playwright's own viewport emulation
and made the "1280x630-at150" and "1279x663-at150" pictures byte copies of the 390x844 ones (2026-12-10). The script now
reads each PNG's header (`width`/`height` = window times 1.5) and stops on a mismatch; check one picture by its size and
look before taking the rest, and at the end that no two pictures of different sizes are byte-identical. Quicker:
`pnpm preview-matches` (two matches held between rounds, about 3 minutes, prints their codes), one held mid-round match
for the player, host console and spectator, one finished match for the final result; then a second script that opens each
code and calls the same `shoot`. About 3 minutes for 113 pictures. Verified 2026-12-10.

**A test run that hangs**: look at the processes' CPU (a few seconds apart): browsers at full CPU while the test says nothing
mean a page that never comes to rest (a fit loop), not a slow test. Stop only the runs you started (`TaskStop`), then free
3901 and 5392 by their PIDs (`netstat -ano -p tcp -n > reports/logs/ports.txt`, `rg "127.0.0.1:(3901|5392) .*ABH"`,
`taskkill //F //T //PID <pid>`), or the next run stops with "is already used". Verified 2026-12-10.

Verified 2026-12-09 (kit v0.58.0).

**Review pictures** (the screens at six sizes, light and dark, for the owner; never committed): a Playwright
script outside the repository (a scratch file, `chromium` from the repository's `@playwright/test`) against the
running preview: it signs in as 1001 (host), 1002 (a player who taps every number), 1003 (a player who never taps
and drops out) through the login address above, plays one timed royale with 12 bots and takes each screen at 1280x720,
1278x629, 1366x768, 1920x950, 1915x1008 and 390x844, as `<screen>-<w>x<h>-<theme>.png` in
`C:\Users\weudl\sbr-review\<name>\`. If it fails it aborts its match (never deleted). A full-length royale takes
a while: check its log within minutes. The folder is outside the repository (`reports/screens/` is git-ignored and only
`reports/screens/latest/` stays). The script is not in the repository; the 2026-12-09 one took 96 pictures
(8 screens). The repository uses no orphan branch for pictures. Not yet verified as a repository command.

## Review pictures for the kit

Planner rules of 2026-12-18 for kit releases (they replace every earlier instruction for adopting a kit version).

**Rule A, kit adoption.** From kit v0.66.5 on, the kit checks every release in Bingo itself: it clones Bingo's
current working branch (below) into its own scratch folder, puts the new kit build in and produces Bingo's review
pictures for the screens that use a changed kit part, at the owner's three windows (1280x630@1.5, 1279x663@1.5,
390x844). It never writes to Bingo's repository. Its DELIVERY section says "checked in seasonal-bingo-royale at
<branch> <commit>: screens ..., no fault" or gives a note. So adopting a release has no final test of its own: take the
new version (the Renovate pull request, or bump it on the working branch with every workflow pin), let CI run, go on.
Build and check nothing by hand for the adoption itself. Test only where Bingo changes its own code (deleting an own
solution a kit part now covers, or acting on a kit note): a small test of exactly that spot, then once at the end the
owner's three windows for that spot only. Other sizes and browsers stay the nightly runs' job.

**Rule B, kit findings.** A kit finding names the screen (below), the window, Bingo's branch and commit, so the kit can
reproduce it with the command below before it fixes anything. Bingo builds nothing around a kit fault in its own code.

**Bingo's current working branch:** `fix/owner-answers-2026-12-15` (draft pull request #105). Whenever the working
branch changes, this line changes in the same commit.

**The command** (in a fresh clone of that branch, after `pnpm install --frozen-lockfile`):

    pnpm review-pictures --kit <kit folder or npm-pack tarball> --screens <names|all> --windows <a,b,c> --out <folder> --port <port>

- `--kit`: a folder with the kit's `package.json` and `dist` (a link into another checkout's `node_modules` is fine) or
  a `.tgz` from `npm pack`; it replaces the installed `@seasonal/kit` in `node_modules` only (`e2e/reviewKit.ts`; no
  package.json, no lockfile). Left out, the installed kit is used. Run it in a clone, not in the checkout the owner
  works in.
- `--screens`: names from the table below, comma separated, or `all` (the default); always taken in the table's order.
- `--windows`: `a` 1280x630@1.5, `b` 1279x663@1.5, `c` 390x844 at ratio 2 (default: all three).
- `--out`: the folder for `<screen>_<window letter>.png`, made when missing. `--port`: the stand-in website's port
  (1024 to 65535; never 4491 or 3903, which are Bingo's own preview and game and stay untouched); the game takes a
  free port.
- Touches: the throwaway database `sbr_e2e_review_<port>` on the dev compose PostgreSQL (5490; made empty, dropped at
  the end, kit K125; `SBR_E2E_DATABASE_URL` names another PostgreSQL), a temporary client build, a data folder in the
  system's temp folder. Never `.env`, never the development database. The dev compose PostgreSQL must be running;
  the command does not start it (a second compose project would collide with it). Matches it makes are aborted at the
  end, never deleted. It prints the kit version and the list of pictures; exit 0 means every picture was written.
- Built from what exists: `e2e/websiteStack.ts` (database, stand-in website with its docked chat strip, game in website
  mode; now takes a port, a database name and a seed), `e2e/acceptance/hardestData.ts` (titles of 60 letters, member
  names of 24 with all three Discord steps), `e2e/acceptance/websiteSweep.ts` (sign-in, posts). New: `e2e/reviewPictures.ts`
  (the command), `reviewScreens.ts` (screens, windows, command line; `apps/server/src/reviewScreens.test.ts`),
  `reviewFixtures.ts` (the matches), `reviewScenes.ts`, `reviewKit.ts`.
- The draws follow a fixed seed (`SBR_DEV_SEED`), the cards follow the member ids: the same numbers every run.

**The screens** (Bingo's hardest fixed states of 2026-12-17: titles of 60 letters, member names of 24, 30 players;
each in website mode with the docked chat strip, as Bingo runs embedded). A match is made only when a screen of its
state is asked for:

| Screen            | Who looks | State it needs                                                             |
| ----------------- | --------- | -------------------------------------------------------------------------- |
| `waiting_room`    | player    | 30 seats, the player in, not started                                       |
| `lobby`           | player    | the same, and three more waiting matches: four rows of "My matches"        |
| `player_round`    | player    | running, 30 players, six numbers drawn, the player never taps: pinned row  |
| `host_running`    | host      | the same match, the host's console                                         |
| `phone_standings` | player    | the same match, the standings in view; 390x844 only                        |
| `spectator_round` | watcher   | the same match, drawn on until the dashed "1" disc shows (at most 40 more) |
| `between_rounds`  | player    | held in the pause after round 1 (the cut is made)                          |
| `cut_card`        | player    | the same, the cut card rewritten in the browser: 27 out, 8 names of 24     |
| `result_player`   | player    | played to the final result by the host's draws                             |
| `result_watcher`  | watcher   | the same finished match                                                    |
| `result_host`     | host      | the same finished match, the host's console                                |

Time: the client build and the start, about a minute; `waiting_room` and `lobby` add seconds; the running screens
about a minute of draws; `between_rounds` and `cut_card` one round; the result screens a whole match played by the
host's draws, several minutes (not measured). Verified 2026-12-18 in a fresh clone of the branch outside the
repository, with the installed kit v0.66.4 as `--kit`, for `waiting_room` and `lobby` at window `a` on port 4651
(the only screens run; both pictures looked at; the port free and the database gone afterwards). The other screens
are written from the same parts and not yet run.

## Ops and installer tests

The installer and ops tests are bash for Linux; they run on GitHub or in a Linux shell, not on Windows under
Git Bash. `bash ops/test/real-site.sh nginx master` and `bash ops/test/real-site.sh caddy master` rehearse the
website install end to end (docs/operator-guide.md §3 "Rehearsal against the real website"; privileged
containers, about an hour per mode; output to `reports/logs/real-<mode>.log`, then `grep -E "FAIL|STOP"` it). Not yet
verified.

**The website route and the identity headers** (the route file in a real nginx and Caddy, forged headers
included) are a server integration test that starts the containers itself (docker):

    pnpm exec vitest run apps/server/test/websiteRoute.integration.test.ts --reporter=dot > reports/logs/website-route.log 2>&1

Companions: `apps/server/test/routeTrusted.test.ts`, `websiteRules.integration.test.ts`,
`websiteLogin.integration.test.ts`. Not yet verified.

**Nightly and before a release**: the whole browser suite is `browsers.yml`, the image build and scan `ci.yml`
on its schedule, knip `knip.yml` (report only). Locally, only on demand: `pnpm exec knip --reporter compact`
(not yet verified). `pnpm verify`, the whole suite, coverage and the real-site rehearsal are not local checks
(CLAUDE.md "Check tiers"), unless a GitHub run is red and its log cannot explain why.
