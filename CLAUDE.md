# CLAUDE.md — Bingo's own rules

The rules that hold for every Seasonal project are the kit's HANDBOOK (`../seasonal-kit/docs/HANDBOOK.md`, checked out beside
this repository): working principles, how we work, the routine for faults, how we check (check tiers, where a check may look and
write, a screen meant to fit, the played match, the nightly runs), hygiene, security. Read it; this page does not repeat it.
Here is only what is Bingo's own.

## Language and sources

- Everything in this repository is English: code, comments, commits, docs, UI strings.
- The specification in `docs/spec/` governs behaviour. If it is silent or contradicts itself on a point, do not invent a rule:
  implement the rest and ask. Configuration defaults live in `packages/contracts/src/config/defaults/`; change none unless asked.
- Decisions of the owner are in `docs/DECISIONS.md`; settled ones are in `docs/archive/`. Open work is `docs/BACKLOG.md`
  (closed items leave it in the commit that closes them); `docs/OPEN.md` is its short view.

## Architecture

- Layers: `domain` ← `application` ← `apps/server`. `domain` has no I/O, no clock, no randomness except injected ports.
  `contracts` holds every shape shared across the wire.
- The client never computes scores, patterns or rankings. The server decides; the client renders.
- Sign-in: standalone Bingo has its own login; embedded in the website only the website's login is reachable (a test locks it:
  `apps/server/test/websiteLogin.integration.test.ts`).
- Limits (file 300 lines, function 60, complexity 12, layer boundaries, unused code) are enforced by ESLint, `tsc` and knip.
  Every source file starts with the standard header (`docs/spec/10-repository-structure.md` §3).

## Working here

- One command per call; a chain of read-only commands (git status/log/diff/show, ls, cat, rg, wc and the like) is allowed.
  The command guard (`.claude/hooks/`, test `apps/server/src/commandGuard.test.ts`) also refuses worktrees, force-push and
  history rewrites. It loads when a session starts.
- The commands for every check are in `docs/HOW-TO-CHECK.md`. When one had to be searched for, add it there.
- Bingo's own ports and folder (no collisions with other games on this PC): preview 4491, game 3903, browser tests 3901 and
  5392, pictures `C:\Users\<owner>\sbr-review\play-latest\`. Read the server's build badge before a measurement.
- The owner's windows: 1280x630@1.5, 1279x663@1.5, 390x844.
- Browser tests and sweeps use their own database (`pnpm test-server`), never the development one. Nothing in a database is
  deleted; matches are aborted (the event log is append-only, `docs/spec/04-database-design.md` §3.3).
- Never print, log or commit secrets, keys, `.env` values or dumps. Never disable a trigger, constraint or other protection.
  No screenshots or videos in the repository.

## Git and releases

- A branch lives as long as one task. It is merged by pull request when finished and checked, then deleted on origin and
  locally. The master run of the merge commit must be green before the next merge.
- All working states go to master; the server changes only when the owner runs his update. He tests master.
- Never force-push, reset or rewrite history. No tag, no image published by hand, nothing on the VPS.
- Kit releases: take the version with every workflow pin; the kit checks it in Bingo itself (K201). A kit fault is a finding with
  the screen, window, branch and commit; Bingo builds nothing around it. Nightly workflows run on master on the same kit version.

## Reporting

Report: the pushed commits, the CI result, lines before and after (code without tests, docs), what was removed, what was reused,
the open questions with a proposal each, and for visible changes what the owner should look at.
