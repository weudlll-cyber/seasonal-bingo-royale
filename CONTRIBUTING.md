# Contributing

Everything in this repository is English: code, comments, commit messages and docs. The rules for Claude Code are in [CLAUDE.md](CLAUDE.md); they apply to human contributors too.

## Setup

Node 22 (the version in `.nvmrc`) and pnpm (`corepack enable`, or `npm install -g pnpm`).

```sh
pnpm install   # also installs the git hooks (lefthook)
pnpm verify    # format check, lint, typecheck, tests
pnpm verify:quiet   # the same; the tests print only their failures (dot reporter)
```

Quiet runs (the kit's HANDBOOK, "How we check"): `pnpm test:quiet [files]` and `pnpm e2e:quiet [spec]` print failures in full and a dot per passing test; long logs go to `reports/logs/` (git-ignored).

## Run the game locally

```sh
docker compose --env-file ops/.env.dev.example -f ops/compose.dev.yml up -d   # PostgreSQL 5490, Mailpit 8490
pnpm dev                                                                       # server 3900, player client 5390
```

Open http://localhost:5390. Development builds have a "Dev sign-in" menu (host, players 1–3; one sign-in per browser window, use a private window for a second person) and the "Test a match" page (play against bots). The server's development features need `SBR_DEV=1`, which `apps/server/dev.env` sets; it refuses to run with a public address. Browser tests: `pnpm e2e` starts a server and client of its own on ports 3901 and 5392, on an empty database that is dropped afterwards, so a run never writes the development database and a running `pnpm dev` stays as it is. The load measurements (`load/`) run against the same test server: start it with `pnpm test-server` (Ctrl+C drops its database).

A filled leaderboard without playing: with `pnpm dev` running, `pnpm demo-league` creates the dev accounts `demo-01` … `demo-10` (e-mail confirmed) and has the server play three short royales among them (fast test rules, leaderboard switch on, no bots); it waits about 3 minutes until they have finished. The season and all-time boards, the profiles (`#/players/demo-01`) and the badges then show real data. Running it again plays three more matches with the same accounts. `pnpm demo-league --remove` removes the accounts with their league and badge rows; matches still running are aborted, finished ones stay in the event log without the accounts. Development only: the route behind it exists with `SBR_DEV=1` and is not in a production build.

## Look at website mode locally

The parts that exist only inside the website (the back link, the Discord step badges, the header, the docked chat strip, the shared call's slot, the "Coming soon" button) are looked at in the kit's local preview before a merge (kit `docs/OPERATIONS.md`, "The local website-mode preview"). **The owner's local view is the production frame** (owner decision of 2026-12-06): a task that ends with "dev server on a branch" ends with the game behind this preview, and its report gives the preview's address. One command, from the repository's root, with the dev compose services running:

```powershell
pnpm preview
```

It builds the client, makes the empty database `sbr_preview` when it is missing (the development database is not used), starts the game in website mode on port 3903 (`e2e/previewGame.mjs`; the settings and a placeholder proxy secret for this computer only are in `e2e/previewConfig.mjs`, nothing to set by hand) and the kit's `sk-preview` in front of it on port 4491 (the kit's default, 4400, may be another game's preview), with "Coming soon" on. It prints the address to open, `http://127.0.0.1:4491/preview/`, and one sign-in address per member. Stop it with Ctrl+C. `pnpm preview:game-website` starts only the game on 3903, for a stand-in started by hand.

The three members are "Preview Admin" (1001), "Preview Tester" (1002, may host and may test) and "Preview Member" (1003, plain). The bar of the preview above the game changes the member without a restart, and its button "Coming soon: off (turn on)" turns "Coming soon" on and off (the page loads again and the game hears the new state at its sign-in; this computer only). Each browser window keeps its own member (the command prints the address of each member for a second window). The client is the built one, so it has no development tools: `pnpm preview-matches` makes two test matches with bots, held between rounds ([docs/operator-guide.md](docs/operator-guide.md) §8b); other matches are played by people (each in a window of their own) or made through the API (`devTools: true`, then `/bots` and `/start`). The shared call is a stand-in; the real one is only on the website. Throw the database away afterwards: `docker exec sbr-dev-postgres-1 dropdb -U sbr --force sbr_preview`.

### Test rounds in the website preview

Test rounds (K139) are looked at in the same preview: while "Coming soon" is on, the game's start form shows "Test round" on and locked, and only the tester and the admin enter; with the button put off, everyone enters and a host or an admin chooses "Test round" for each round (off by default). Sign in as the member you need with `&as=<id>`: `http://127.0.0.1:4491/login?next=%2Fgames%2Fbingo%2Fauth%2Fwebsite&as=1002`. `pnpm e2e:preview` ([e2e/testRoundsPreview.spec.ts](e2e/testRoundsPreview.spec.ts)) plays both through against the running preview and leaves "Coming soon" on; it starts nothing itself (start `pnpm preview` first) and is no part of CI.

## Branching

- `master` is always releasable.
- One topic, one branch: create `feat/<topic>`, `fix/<topic>`, `docs/<topic>` or `chore/<topic>` from `master` and keep it until the topic is done; then it is merged once and deleted ([08 §2](docs/spec/08-devops-architecture.md)).
- Push after every commit, so the work is never only on one machine.
- Never force-push and never rewrite published history.

## Commits

[Conventional Commits](https://www.conventionalcommits.org/): `feat(match): …`, `fix(chat): …`, `docs(spec): …`, `chore(repo): …`, `test(domain): …`. Small logical steps; code, header comments, docs, `docs/BACKLOG.md` and `docs/OPEN.md` change in the same commit ([10 §5](docs/spec/10-repository-structure.md)).

The pre-commit hook formats staged files with Prettier. Lint, typecheck and tests run in `pnpm verify` and CI.

Testing (the kit's HANDBOOK, "How we check"; the commands are in [docs/HOW-TO-CHECK.md](docs/HOW-TO-CHECK.md)): before a push run lint, typecheck, `pnpm verify` when the change can affect it, and the e2e and unit specs that read what you changed, in Chromium (`SBR_E2E_BROWSER=chromium pnpm e2e:quiet <spec>`). A pull request runs in CI the browser specs of what changed, in Chromium; the whole suite in three browsers runs nightly (`browsers.yml`). Run a single spec locally only to reproduce a CI failure.

Which heavy run proves what (owner decision of 2027-01-01): a change to how a screen looks is proven with the screen bench against the baseline artifact, every differing picture opened, and needs no Played match and no Sweep; Played match (both modes), Sweep and Browsers run once at the end of a whole rebuild or when the change touches the game's flow, the server, or what a recording contains, never per piece or per fix; a screen without a recording gets its recording and mount first when the task changes it; after a merged visible change the baseline is taken again on master. Details: [docs/HOW-TO-CHECK.md](docs/HOW-TO-CHECK.md) "Which run proves what".

## Pull requests and review

Every pull request goes through the [code review checklist](docs/code-review-checklist.md); the PR template links it. The full `verify` runs on GitHub for the pull request ([docs/HOW-TO-CHECK.md](docs/HOW-TO-CHECK.md) says what to run locally before a push): ask for review once its run is green.
