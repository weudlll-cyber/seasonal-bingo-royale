# CLAUDE.md — Working rules for this repository

## Language

Everything in this repository is English: code, comments, commit messages, docs, UI strings.

## Source of truth

- The specification in `docs/spec/` governs behaviour. Read the sections a task names before changing code, and cite them in the report.
- If the spec is silent or contradictory on a point you need, do not invent a rule: implement the rest, and list the question in the report.
- Configuration defaults live in `packages/contracts/src/config/defaults/`. Do not change a default unless the task says so.

## Architecture rules

- Layers: `domain` ← `application` ← `apps/server`. `domain` has no I/O, no clock, no randomness except injected ports. `contracts` holds every shape shared across the wire.
- Client code never computes scores, patterns or rankings. The server decides; the client renders.
- File ≤ 300 lines (test files have no file limit), function ≤ 60 lines (tests included), complexity ≤ 12. Split by responsibility, not by line count.
- Every source file starts with the standard header (docs/spec/10-repository-structure.md §3). Important blocks get inline comments.

## Hygiene in every task

- Before writing a helper, search for an existing one; name reused helpers in the report.
- No dead code, no unused variables or exports in the area you touched; things noticed elsewhere are reported, not changed.
- Update header comments, inline comments, docs and line references in the same commit as the code.
- When a task closes an item, move it in `docs/BACKLOG.md` from part one to part two in the same commit, then align `docs/OPEN.md`.
- New dependencies: name each one and the reason in the report.

## How we check

The Seasonal projects' one rule (kit HANDBOOK "How we check"; owner decisions of 2026-11-06, 2026-11-23, 2026-11-25, 2026-11-27 and 2026-11-28, kit K82, K110 and K127). "Done" for a piece means built, pushed and quick-checked.

The kit's documents named in this file (HANDBOOK, OPERATIONS, CHANGELOG) are `docs/HANDBOOK.md`, `docs/OPERATIONS.md` and `CHANGELOG.md` of the seasonal-kit repository, checked out beside this one (`../seasonal-kit/`); they are not in this repository.

### The sheet of commands

Owner decision of 2026-12-09, for every Seasonal project (kit K156): [docs/HOW-TO-CHECK.md](docs/HOW-TO-CHECK.md) holds the exact command for every check and helper (when to use it, what it touches, how long it takes, how to read a failure).

- Read it before the first check of every task.
- Whenever a check had to be searched for, guessed or retried, write the way that worked into the sheet in the same commit.
- A run that searches for something the sheet already answers is a defect of the sheet: fix the sheet.

### Check tiers

The kit's four tiers (kit HANDBOOK "Check tiers", K150, since v0.56.0; owner decisions of 2026-11-23, 2026-11-26 and 2026-12-06). Where the sections below are stricter, they win.

1. **Every change, locally:** lint and format check of the touched files; typecheck; the fast tests of the touched packages with a quiet reporter; a browser spec only when the change touches what that spec checks, that one spec in one browser. The dependency audit before a task's first push and after a red `security` job. Never a full local run (`verify`, the whole browser suite, full coverage), unless a GitHub run is red and its log cannot explain why.
2. **On GitHub, per pull request:** the full `verify`; the browser specs of what changed; the image build only when a Dockerfile, a compose file or a lockfile changed; the kit's scan on every pull request (its required check `scan / scan` never arrives when the caller skips the reusable workflow). A docs-only change (Markdown at the root, `docs/**`, `reports/**`, `.github/**/*.md`; never `docs/PRIVACY-DATA.md`, which the server reads) runs only the `docs` job (format check of the changed files) and `security`; the other jobs report as skipped. The detection is the kit's `changes.yml` (`ci.yml` job `changes`) and fails closed: without a base or a working diff every job runs. CodeQL runs as before.
3. **Nightly:** the whole browser suite (`browsers.yml`), the image build and scan (`ci.yml` on its schedule), the sweep in three parts (`sweep.yml`) and knip (`knip.yml`, report only, never on a pull request, never blocking).
4. **Before any production release:** everything, including the sweep in parts, the before/after images for the owner (`sk-compare`) and ZAP.

### Adopting a kit release, and a kit finding

Planner rules of 2026-12-18; the details and the command are in docs/HOW-TO-CHECK.md "Review pictures for the kit".
From kit v0.66.5 on, the kit checks every release in Bingo itself and says so in its DELIVERY section, so adopting a
release has no final test of its own: take the version with every workflow pin, let CI run, go on. Test only where
Bingo changes its own code (small test of that spot, then once the owner's three windows for that spot only). A kit
finding names the screen, the window, Bingo's branch and commit; Bingo builds nothing around a kit fault. The working
branch named in that section is kept current in the commit that changes it.

### A small task

- Locally, before each push: the typecheck, the lint of the touched files and the fast tests of the changed files; when the change touches what a browser spec checks (a UI text, test id, route or event wording: `rg` over `e2e/` and `**/*.test.*`), that one spec in one browser, never the whole browser suite.
- The full checks run on GitHub through the draft pull request. Do not wait for CI between the pieces of a chain; look at the latest run once at the end and before every merge, and fix a red run on the same branch. `pnpm verify` is not run locally.

### A big move (a kit adoption, a migration, a task of many known changes)

- Build all changes first. Between them: typecheck, lint of the touched files, unit tests of the touched package.
- Then one round of the real checks, each once: the browser specs that cover the changes, the sweep (once, at the end), a rehearsal where ops changed (only what the change can have altered: list it first), the draft pull request's CI.
- A fault is fixed and only what the fix can have changed is checked again: a colour, the contrast check of the screens concerned; a size or spacing of a shared part, the screens that show it; anything else, the one screen. No further full run. No walks or measurements between the pieces.
- The report says how many full runs there were and why. An exemption names its reason: a kit part (`file:line`) or an owner decision. Anything else is fixed.
- Line counts once, at the hand-over, for the whole branch against `master`. One written report (`docs/MORNING.md`); the final message gives only the pushed commits, the CI result, the open questions with a proposal, new kit findings and the report's path.

### Every task

- Each new test fails once before its fix. Never re-run a check on an unchanged tree.
- The full browser suite runs nightly and on demand (`browsers.yml`), not on every pull request; a pull request runs the unit tests, the static checks and the browser specs of what it changed. A red nightly run is fixed before the next merge.
- Dependency audit (owner decision of 2026-12-01, every game; kit HANDBOOK "How we check", K132): before the first push of a task, and after every red `security` job, run `pnpm audit --audit-level high` locally (all dependencies, development ones included) and fix what it reports in the same push: the lowest fixed version, in the lockfile only. It is not a hook: the pre-commit hook stays fast and offline; gitleaks, the licence check and the image scan stay on GitHub. The osv-scanner of the `security` job can know an advisory `pnpm audit` does not (GHSA-37g9-w4hg-h9qr, 2026-12-01): a red `security` job is fixed from its own log even when the audit is clean.
- After a merge, check the master run of the merge commit before the next merge and before the final report; if it is red, stop and fix master first.
- Your own play-throughs (acceptance, screenshots) use the fast test rules / "Short royale rounds", except one realtime royale at full length per task that changes the game screens or rules.

### A screen meant to fit

Owner decisions of 2026-11-28, for every game (kit K127, K128).

- A screen meant to fit (a round, the screens between rounds, a result, a lobby with a few matches) shows no page scroll at any desktop size, and its panels show their content whole. It is looked at 1024x600 first.
- A list longer than the window scrolls inside its box, and the box keeps a floor of items in sight (the sweep's `floors`; `first: true` where a decision means the first items).
- Where layout alone cannot fit, use the kit's fit (`useFitScale`, `fit.css`, scale floor 0.6), never fixed sizes.
- The sweep looks at the edges: the kit's five window sizes and, as `edges`, one size just below each width or height where Bingo's own layout switches (the tighter side, K129), with 1278x629 (the owner's window). The sweep is its own workflow (`.github/workflows/sweep.yml`, `pnpm sweep`: by hand on a branch and nightly on master), never part of a push or a pull request (K130).
- A re-check after a fix runs only what the fix can change. Size or spacing: the probe and the floors at the sizes where the finding appeared, plus 1920x950, 1024x600, 320x568 and the 32 px font, without axe (`sizes`, `themes: ['light']`, `checks: ['probe', 'floors']`; in Bingo `SBR_SWEEP_CHECKS=probe,floors,axe`, because its own text rules ride on the axe step). A colour: contrast only (`checks: ['contrast']`). A match needed to reach screens is played once per re-check.

### The played match

Owner decision of 2026-12-12, for every game (kit HANDBOOK "A played match proves it", K171, K172, since v0.61.0).

- A change that can alter a screen is proven by one played demo match, watched from the lobby to the final result and
  looked at, not by single screens at chosen moments. A change that cannot alter a screen needs none; the report says
  why.
- Fault work follows "Working routine for faults" instead: screens are opened directly, with no played match.
- `pnpm play` runs it (every role and window, the kit's probe following the whole match); the pictures are looked at
  in full size. How, and the demo match's start button: docs/HOW-TO-CHECK.md "The played match" and
  docs/concepts/played-match.md. Nightly by `.github/workflows/play.yml`.
- A rule that lets a part shrink or grow states where it stops: for Bingo's own parts in the table of
  docs/concepts/arena-look.md "Where a part stops shrinking or growing"; a new or changed rule updates it.
- A part that moves carries `data-sk-motion` while it moves.
- Only the last run's pictures are kept.
- A repair must not create a new fault (owner decision of 2026-12-13): every run is compared with the run before
  (docs/HOW-TO-CHECK.md "The played match"). Every NEW finding counts as caused by a change since that run: name its
  commit and line and rework that change so the old and the new fault are both fixed, with no second patch on top.
  The report gives the NEW/GONE/STAYED table of each run and the cause of every NEW finding. The owner tests only a
  state whose last run has no NEW finding and no known fault at the owner's window.
- The owner decides on every NEW finding, each time anew. Findings taken while rows move are shown to the owner,
  never counted or dropped by a rule (owner decision of 2026-12-14).
- Refit freezes are fixed at their cause in the kit (v0.64.0, kit K180), with no Bingo workaround (owner decision
  of 2026-12-14).

- Bingo's own ports and folder (owner decision of 2026-12-14, so game sessions on this PC never collide): the
  preview 4491, the game port 3903, the played match's pictures `C:\Users\<owner>\sbr-review\play-latest\`. Never
  another game's port or folder. Before a measurement or a played match, read the server's build badge (game and
  commit, docs/HOW-TO-CHECK.md) and stop the run when it is not Bingo's current head; never measure a foreign
  preview. Stop only processes you started.

### Where a check may look and write

The kit's four rules (kit HANDBOOK "Where a check may look and write", K125; owner decision of 2026-11-27).

- A change that matters only on a server (a database health check over TCP, say) is made with the way to the server and rehearsed there with a fresh install, not as a change of its own before it. Note it in `docs/GO-LIVE.md` until then.
- Browser tests, sweeps and measurements never write the owner's development database: they use their own database, made empty and dropped afterwards (`pnpm test-server`, ports 3901 and 5392; docs/spec/08-devops-architecture.md §1.1). No old test data is kept or carried over, and nothing in the development database is deleted (D64).
- Browser journeys use fixed seeds and handle every outcome chance can give. A test that fails on a lucky outcome is a test defect, not a flaky run to repeat.
- A website-mode part is looked at in the kit's local preview (`sk-preview`, kit OPERATIONS "The local website-mode preview"; CONTRIBUTING.md "Look at website mode locally") before a merge, on a database of its own; the real shared call only on the website.
- The owner's local view is the production frame (owner decision of 2026-12-06): every task that ends with "dev server on a branch" ends with the game behind `sk-preview` (`pnpm preview`, address `http://127.0.0.1:4491/preview/`: the website stand-in with the back link, the docked chat strip, the call slot and the "Coming soon" button), and the report gives that address instead of the bare port. The bare dev server (`pnpm dev`, 5390) stays for tests.

## Nightly runs are current, and every order starts with them

Owner rule of 2026-12-15, standing, for this repository. It is part of the working routine.

- Every nightly workflow (the browser suite in every browser, the played match, the sweep, the security and quality
  jobs: `ci.yml`, `browsers.yml`, `sweep.yml`, `play.yml`, `knip.yml`, `codeql.yml`) runs on master, on the kit version
  master uses. A workflow that names a kit version (`weudlll-cyber/seasonal-kit/.github/workflows/<name>.yml@<tag>`: in
  `ci.yml`, `play.yml`, `release.yml`, `release-dry.yml`) moves to the new tag in the same change that moves the
  `package.json` pins. Renovate keeps both together (`renovate.json`, group "seasonal kit"), so a pin cannot fall behind.
- Every order starts with the last nights' runs: before any other work, look at the scheduled workflows' results
  (`gh run list --event schedule`, per workflow). Anything red, or a finding a nightly run lists, goes on the order's
  fault list and is fixed under the routine below, not reported separately. A run that could not run at all (install,
  timeout, runner) is an obstacle and is removed.
- A schedule runs the workflow file of the default branch: a workflow that exists only on a work branch has no
  nightly run until it is merged. The commands: docs/HOW-TO-CHECK.md "The nightly runs".

## Fixed data for comparisons, one random case a night

Owner decisions of 2026-12-17, for every Seasonal project.

- A comparison after a change uses fixed, hardest test data: the longest names, the most players, the largest numbers.
- The nightly runs play one random case per game a night. A case they find goes into the fixed data, and the fixed set stays small.
- A nightly run stays within about one hour.

Where Bingo stands, and where the data is: docs/HOW-TO-CHECK.md "Fixed and random data".

## Working routine for faults

Owner rules of 2026-12-14 (D70), for every fault order from that day on. Where an older rule in this file says otherwise, this one wins.

- A fault found during the work is fixed right away, not reported. A report comes only when no known fault is left. Cosmetic faults are faults and are fixed too.
- When a fault appears, first check whether the last change caused it. If so, rework that change so the old fault stays fixed and the new one is gone; never a patch on top.
- Before repairing a spot, look in the git history whether it was repaired before. If more than once, rework it at its cause instead of repairing it again.
- After each change, a small test of exactly what changed: the unit tests of the touched files, and that screen at the three windows.
- Only when all small tests pass (and, where the order adopts a kit release, the release is adopted): one larger test at the end, every screen of the fault list opened directly (demo state, scene or dev route) at the three windows with the longest names and full content, every picture looked at in full size. No played matches and no long runs. One game's test at a time on this machine, leaving cores free.
- A matter that needs the owner (whether something is meant, or a change to how a screen looks by design) does not stop the work: leave that item, finish everything else, and list it at the end as a question with a picture and a proposal.
- The owner's windows: 1280x630@1.5, 1279x663@1.5, 390x844. Items outside them stay out.
- Faults of the kit are fixed in the kit, with no workaround in the game. If one still shows after the kit release is adopted, first check whether Bingo uses the kit part wrongly; if so fix that here, otherwise the measurement goes to the kit planner.

## Working cheaply

Owner decision of 2026-11-06: spend fewer tokens without testing or checking less.

Owner decision of 2026-11-23: these saving rules apply to every Seasonal project.

- Test runs print failures only: `pnpm test:quiet`, `pnpm verify:quiet`, `pnpm e2e:quiet` (dot reporters, failures in full); never read a passing run's full output.
- Long logs (install/Ubuntu tests, the real-site rehearsal, loadcheck, CI job logs) go to a file under `reports/logs/` (git-ignored); read only the failing part (grep/tail), never the whole log.
- Screenshots are taken for the owner, not for checking: check with assertions; open an image yourself only when an assertion cannot decide it.
- Screenshots and other check images are never committed (`reports/screens/` and `reports/logs/` are git-ignored) and are deleted once checked; only the final review set of a piece stays in `reports/screens/latest/` (owner decision of 2026-11-21).
- Wait for CI with one blocking command (`gh run watch <id> --exit-status`, output to a file), not by polling.
- Read large files by searching first and reading only the lines needed.
- A flaky test is fixed at its cause the first time it flakes, not re-run.

## Git

- Work on the branch the task names. Push after every finished piece of work.
- Merge only when the task explicitly allows it. After a merge, check CI for the merge commit (`gh run list --branch master`) as "Every task" under "How we check" says (before the next merge and before the final report) and report it.
- Never force-push or reset. After a branch is merged, delete it on origin and locally; if the master run of its merge commit turns red, fix master on a new branch.
- Accounts created for a test are removed by that test; matches it created are aborted, never deleted (the event log is append-only, docs/spec/04-database-design.md §3.3).
- Never disable a trigger, constraint or other protection. If a task needs that, list it under the owner's questions in the report and continue without it.
- Run commands one at a time. Do not chain them with `&&`, `;` or `|`; chained commands do not match the permission rules and make the owner approve them by hand. The command guard below refuses them.

## Command guard

Owner decision of 2026-12-03, for every project: the rules "one command per call", "no worktrees" and "no force-push, no history rewrite" are enforced by a Claude Code PreToolUse hook (`.claude/hooks/command-guard.mjs`, which reads a command with `.claude/hooks/command-scan.mjs`; registered in `.claude/settings.json` for Bash, PowerShell, Agent, Task and EnterWorktree; tested by `apps/server/src/commandGuard.test.ts`), not only by instructions. The hook refuses with one line saying what to do instead:

- A Bash or PowerShell command with `&&`, `||`, `;`, a pipe `|`, a lone `&`, or more than one command line, outside quotes. Quoted separators (`grep "a|b" file`), an escaped `\;` and one heredoc (`git commit -F - <<'EOF'`) pass; a heredoc counts as one command only if it is the only one. The script of `bash -c`, `powershell -Command` and `cmd /c` is read the same way; an encoded command is refused.
- `git worktree` (any subcommand); a `git push` with `--force*`, `-f` or a `+refspec`; `git filter-branch`, `git filter-repo`, `git replace`; an Agent/Task call with `isolation: "worktree"`; the EnterWorktree tool.
- A command it cannot read reliably (an open quote, a heredoc without its end): it fails closed.

A session loads the hooks when it starts: after this file or the hook changes, restart the Claude Code session (a chat that was open before keeps the old rules).

## Before reporting

Check as "How we check" says. Report: lines before/after per touched file, what was removed, what was extracted, what was reused, what was noticed but left alone, test results, and for visible changes what the owner should look at ("Test a match" seed when available).
