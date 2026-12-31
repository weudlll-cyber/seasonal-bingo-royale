# 08 — DevOps Architecture

> Part of the Seasonal Bingo Royale specification. Index: [README](README.md).
>
> Status of 2026-12-30: this page describes what exists (`.github/workflows/`, `ops/`, `apps/server/src/config/env.ts`); what was planned and is not built is in §9.

## 1. Environments

| Env | Where | Data | Purpose |
|---|---|---|---|
| `development` | Developer machine (Windows/macOS/Linux), `docker compose -f compose.dev.yml` for Postgres; apps run with `pnpm dev` (Vite HMR + tsx watch) | Seeded demo data, fake mailer (Mailpit) | Building and the owner’s browser checks |
| `staging` | Its own VPS: one environment per server (the installer refuses a second one, operator guide §8); same VPS as production is not built (§9) | Synthetic data, never production copies | Release candidate check before production |
| `production` | VPS, Compose project `sbr-prod` | Real | Live |

Every environment runs the **same container image**; differences are environment variables only. The image contains no domain or host name — the address is entered at install and read at runtime (owner rule from the race project, 2026-09-07, applied here as the default).

### 1.1 Local dev ports (fixed, bound to `127.0.0.1`)

| Service | Port | Started by |
|---|---|---|
| Server (HTTP + WS) | **3900** (`SBR_PORT` default, `env.ts`; the client's proxy target, `apps/web/vite.config.ts`) | `pnpm dev` (apps/server) |
| Player client (web, Vite) | **5390** | `pnpm dev` (apps/web) |
| Test server (browser tests, load measurements) | **3901** | `pnpm test-server`, Playwright (e2e/testServer.ts) |
| Test client (web, Vite) | **5392** | Playwright (e2e/playwright.config.ts) |
| Website-mode preview: game server, stand-in website | **3903** (the game, `package.json` `gamePort`, `e2e/previewGame.mjs`), **4491** (the kit's `sk-preview`) | `pnpm preview` (CONTRIBUTING.md) |
| PostgreSQL | **5490** | `docker compose -f ops/compose.dev.yml up -d` |
| Mailpit (SMTP) | **1090** | compose |
| Mailpit (web UI) | **8490** | compose |

Reserved for this project (never used by other projects on the
same machine): `3900`–`3903`, `4491`, `5390`–`5392`. `3900` is the development server, `3903` the preview's game: they are two things, not two names for one port.

Ports **off-limits** (used by other owner projects): `3800`, `5380`, `7880`,
`7881`, `3478`, `5349`, `50000–50499`, `4000`, `5173`, `4173`, `5273`, `8000`.
Before starting anything on a port, check it is free; if a port of this project
is held by an earlier run of this project, stop that process first.

Every development page shows a small fixed badge **"Bingo · dev · &lt;port&gt;"**
in a non-intrusive corner (both clients and the server-rendered placeholder
page). The badge is compiled out in production builds — it is tied to
`import.meta.env.DEV` on the client and to `SBR_DEV=1` on the server.

The server fails closed: without settings it runs as production (`NODE_ENV` defaults to
`production`), and every development feature — quick sign-in, Test a match, fast test rules,
bot fill, the system-abort route, load accounts, the plain-http cookie, the dev badge — needs
`SBR_DEV=1`, which the server refuses when `SBR_PUBLIC_URL` is not a localhost address.
`pnpm dev` (apps/server/dev.env), the integration-test harness and the test server set it
explicitly. The sweep's test server also sets `SBR_DEV_SEED` (64 hex characters; owner answer of
2026-12-17): every match takes that seed and a counted id, so the draws repeat from run to run. It is
refused without `SBR_DEV=1`, and only for a database made empty for the run.

**Tests never write the development database** (kit K125, 2026-11-27). The browser tests and
the load measurements run against the test server on its own ports, so a run never meets a
running `pnpm dev`. Its database (`sbr_e2e`; a website stack's `sbr_e2e_website_w<n>`) is made
empty on the same PostgreSQL, filled by the migrations only and dropped afterwards; its data
folder is a temporary one. Starting it never recreates a running dev container.

## 2. Branching and release flow

- `master` is always releasable and protected: PR required, CI green required, merges are merge commits (one topic = one branch = one merge).
- One topic = one branch until the topic is done, then one merge (owner workflow rule).
- A work branch is verified through its pull request to `master` (§3): every push to it runs CI once, as the pull request's run. Pushes to `master` run CI as well.
- Releases: tag `vX.Y.Z` (SemVer) on `master` with a green run there → the Seasonal kit's release workflow builds, signs (keyless) and publishes the image `ghcr.io/<owner>/seasonal-bingo-royale:X.Y.Z` with its SBOM, then the GitHub release with notes generated from Conventional Commits (v0.35.0, kit K109). The installer verifies that signature before it takes the image (09 §4).
- Staging (`vX.Y.Z-rc.N`) is a second environment on its own server; the operator runs `sbr update <version>` there and on production (pull model, no CI credentials on the server).

## 3. CI pipeline (GitHub Actions)

Triggers: pull requests to `master`, pushes to `master`, tags. A push to a work branch runs no job of its own; with an open pull request it starts that pull request's run, so one push gives one run (QUIET-CI, 2026-11-01: before, each push to a branch with an open pull request ran twice and each failure was mailed twice). CodeQL has the same triggers plus its weekly schedule.

| Job | Contents | Blocks merge |
|---|---|---|
| `changes` | which files the push touched (`e2e/changedSpecs.ts`), so a documents-only change skips what it cannot affect | — |
| `verify` | ESLint (incl. boundaries, max-lines, unused variables), Prettier check, `tsc --noEmit`, Vitest unit and integration (Testcontainers Postgres) with the coverage thresholds ([12-testing-strategy.md](12-testing-strategy.md)); `coverage-integration` runs the integration tests once more for the server's coverage report | yes |
| `e2e (chromium)` | Playwright in Chromium: the specs of what the change touched (`e2e/changedSpecs.ts`: documents and unit tests none, a spec itself, the admin, account and league folders their specs, anything else all), the timing specs after the others; the Playwright container image with PostgreSQL as a job service; traces of failed tests kept for a week. The whole suite in three browsers runs nightly and on demand (`browsers.yml`, kit K106); a red night is fixed before the next merge | yes |
| `security` | `pnpm audit --prod`, osv-scanner (fails on 7.0 or more), gitleaks over the full history, the license check; CodeQL has its own workflow (`codeql.yml`, pull requests and weekly) | yes (high/critical) |
| `docs` | Markdown link check between the repository's files (offline), and the Prettier check of a documents-only change | yes |
| `image` | Docker build, size budget (≤ 250 MB) | yes on PR to `master` |
| `scan` | the Seasonal kit's reusable scan (K108): Trivy over image and lockfile, a ZAP baseline against the started app; job summary and artifact | yes (high and critical, K113): `blocking: true` |
| release | on tag: the kit's `release.yml` (amd64, arm64; GHCR; CycloneDX SBOM; cosign keyless) and the GitHub release (`release-dry.yml` is its dry run) | — |

Actions pinned by SHA, `permissions: contents: read` default, no secrets available to PRs from forks.

Concurrency: a newer push to a pull request's branch cancels that pull request's older run; on `master` every commit has its own concurrency group and is never cancelled, so each merge commit gets a finished run even when merges follow each other quickly.

Nightly runs (decision of 2026-12-15): every scheduled workflow (`ci.yml`, `browsers.yml`, `sweep.yml`, `play.yml`, `knip.yml`, weekly `codeql.yml`) runs on master and uses the kit version master uses; a workflow that names a kit tag moves with the `package.json` pins in the same change, and Renovate moves them together. Every order starts with the last nights' results; red runs and findings join the order's fault list. Commands: [HOW-TO-CHECK.md](../HOW-TO-CHECK.md) "The nightly runs".

Note for operators of this repo: a green local check is not a green CI — after every merge to `master` the CI run for the merge commit is checked (`gh run list --branch master`).

## 4. Containers

- **Image sources** (2026-12-16: Docker Hub’s pull limit refused whole CI runs). The compose files and the Dockerfile take their images from Docker Hub by default, through one variable, `SBR_REGISTRY` (a prefix; empty on the owner’s server and on a developer’s machine). Only GitHub’s runners use `mirror.gcr.io`, Google’s mirror of Docker Hub, with the digests unchanged: the workflows name it or set the variable, the played match through the `env` input of the kit’s `play.yml` (since v0.64.6). CI’s Mailpit comes from `ghcr.io/axllent/mailpit`.
- Multi-stage Dockerfile (`Dockerfile`): build, then `runtime` on `node:22-alpine`, non-root, `NODE_ENV=production`, only `dist/` and prod deps.
- One image runs three commands: `server` (HTTP + WS + scheduler), `migrate`, `cli`.
- Healthcheck: `GET /healthz`.
- Resource defaults (Compose, set in the env file): app `SBR_APP_CPUS` / `SBR_APP_MEMORY` 3 CPUs / 1 GiB, Postgres `SBR_DB_CPUS` / `SBR_DB_MEMORY` 1.5 CPUs / 1 GiB, Caddy 0.25 CPU / 128 MiB; swap equals the limit (none). Sized from the load check of 2026-11-04 (12 §5): peaks app 1.99 CPUs / 328 MiB, Postgres 0.78 CPU / 79 MiB, plus at least 50 %. A container that reaches its memory limit is restarted by Docker (`restart: unless-stopped`); other containers on the host are not touched.

## 5. Configuration and secrets

- Runtime config only via env vars, validated at startup with zod (`apps/server/src/config/env.ts`); the process exits with a clear message on missing/invalid values.
- The variables (from `env.ts`):
  - Required: `DATABASE_URL` (in production the app role `sbr_app`; `SBR_MIGRATIONS=check` makes the app refuse to start while a migration is missing, `apply`, the default, migrates at start), and `SBR_SEED_KEY` (64 hex characters: the AES-256-GCM key that seals match seeds at rest, 04 §3.3; only `SBR_DEV=1` uses a fixed key, which the test suites set; `NODE_ENV=test` alone does not, and `SBR_DEV=1` is refused for a public address or an `SBR_HOST` beyond this machine).
  - Address and proxies: `SBR_PUBLIC_URL` (its origin may open the WebSocket and the reset mail's link is built from it; required unless `SBR_DEV=1`, the installer always writes it), `SBR_BASE_PATH` (default `/`; `/games/bingo/` inside the website), `SBR_TRUSTED_PROXIES` (whose `X-Forwarded-For` is believed; none by default), `SBR_ALLOWED_ORIGINS` (extra WebSocket origins), `SBR_HOST` / `SBR_PORT` (default `127.0.0.1:3900`).
  - Sign-in: `SBR_AUTH_MODE` (`local` or `website`, D37); in website mode `SBR_WEBSITE_PROXY_SECRET` (at least 32 characters, needed with `SBR_PUBLIC_URL` and `SBR_TRUSTED_PROXIES`), the eight header names the env file may rename (`SBR_WEBSITE_HEADER_ID`, `_NAME`, `_ROLES`, `_EMAIL_VERIFIED`, `_CAN_HOST`, `_STEPS`, `_GUEST`, `_FIGURE`; the route clears ten in all, 07 §2.3) and `SBR_WEBSITE_LOGIN_PATH`; the website's chat beside the game (07 §6): `SBR_CHAT_PATH` (its embed page on the site, default `/embed/chat`) and `SBR_CHAT_ROOM` (the room's slug, default `bingo`).
  - Other runtime settings: `SBR_LOG_LEVEL`, the feature flags `SBR_FEATURE_EMAIL_VERIFICATION` (league points need confirmed e-mail addresses, D59) and `SBR_FEATURE_GUESTS` (two-factor sign-in has no flag: always required for local admin accounts, D60), the outgoing mail `SBR_SMTP_HOST`/`PORT`/`USER`/`PASSWORD`/`FROM` (password reset, D60), the socket caps `SBR_SOCKETS_PER_ADDRESS` (50) and `SBR_SOCKETS_PER_SESSION` (5) (06 §8), `SBR_WEB_DIR` (the built client, set by the image), `SBR_DATA_DIR` (the maintenance flag), `NODE_ENV` (default `production`) and `SBR_DEV` (development features, refused for a public address).
  - The env file also holds what the install and the stack read, never the app: `POSTGRES_PASSWORD`, the database roles' `SBR_DB_OWNER_PASSWORD`, `SBR_DB_APP_PASSWORD` and the owner's `SBR_MIGRATION_DATABASE_URL` (the compose file blanks them for the app), the resource limits (`SBR_APP_CPUS`, `SBR_APP_MEMORY`, `SBR_DB_CPUS`, `SBR_DB_MEMORY`), the backup recipient `SBR_AGE_RECIPIENT` (public key only), Caddy's address and TLS, the website route settings and the SMTP settings (the app sends the password-reset mail through them, D60).
  - Not built (§9): a master key `SBR_MASTER_KEY`, a session pepper, `SBR_METRICS_BIND`, `VAPID_*`. The match seed is sealed with `SBR_SEED_KEY`; session tokens are stored hashed.
- Everything else (game rules, technical limits, screens and texts, the league) lives in the DB and is edited in the admin area.
- Secrets file `/etc/sbr/<env>.env` (0600), generated by the install script; documented rotation procedure for each secret.

## 6. Observability

Built: logs, the metrics endpoint, the audit log. Not built: §9.

| Signal | Tooling | Notes |
|---|---|---|
| Logs | Pino JSON → Docker `local` log driver with rotation (20 MB × 5 per service, `ops/compose.yml`) | |
| Metrics | `GET /metrics` on the app's own router (05 §2.5; never reachable through a proxy) | scraped from inside the server |
| Uptime | An external checker (Uptime Kuma on another machine, or a hosted free tier) on `/healthz` | outside the VPS; the operator's choice |
| Audit | `audit_log` table (03 §16), shown in the admin area's History | |

Besides Node's defaults (`sbr_process_*`, `sbr_nodejs_*`) and `sbr_matches_running`, the tap breakdown of 12 §5. It holds five histograms:
- `sbr_tap_lookup_seconds`: the gateway before the engine;
- `sbr_tap_wait_seconds`: arrival until the tap's batch starts;
- `sbr_tap_batch_seconds{phase=decide|append|publish}`;
- `sbr_tap_handled_seconds`: the whole tap until its answer;
- `sbr_tap_batch_size`.

And the game sockets refused (audit-3 S4): `sbr_ws_refused_total{reason=origin|address|session}`.

And the store (PERF-TAPS): `sbr_store_append_round_trips{kind=taps|other}`, the round trips to PostgreSQL per stored batch (1 for a batch of taps, a draw or a window close; more for a join, the finish or a batch with a snapshot).

Also what the live updates cost (12 §5):
- `sbr_live_build_seconds{kind=fetch|frame}`: building and serializing a state answer (after its waits) or a step's frames;
- `sbr_live_bytes_total{kind}`: the answers' bytes, and the frames' bytes times their recipients.

`sbr loadcheck` reads them before and after its run and prints the tap breakdown (with the round trips per tap batch) and the per-draw cost. `sbr loadcheck --cpuset <cpus>` pins the load generator to those CPUs (instead of capping it at 2), so its own work does not count as the game's.

## 7. Dependency and patch policy

- Renovate grouped PRs (`renovate.json`; a version waits its minimum release age of 3 days); security PRs immediately.
- Major version upgrades of core building blocks (Node, React, Fastify, Socket.IO, node-postgres, Vitest) are done **before** a release goes live, not right after (same principle as the owner set for the race project on 2026-10-18).
- Base image: the runtime stage takes Alpine security fixes at every build (`apk upgrade`); a weekly rebuild is not scheduled (§9).

## 8. Developer experience

- `pnpm dev` starts everything for local work: the server on **3900** and the player client on **5390** in parallel. PostgreSQL and Mailpit are started separately with `docker compose -f ops/compose.dev.yml up -d` so the dev stack keeps running across restarts. `pnpm verify` runs what CI's `verify` job runs. The server restarts on changes to its own sources and the workspace packages only (`tsx watch`). The full e2e suite in all browsers runs in CI only; locally the specs that read a change run in Chromium (docs/HOW-TO-CHECK.md).
- `.vscode/` holds the recommended extensions and the launch settings.
- `CLAUDE.md` at the repo root holds Bingo's own rules and points to the kit's HANDBOOK for the shared ones (see [10-repository-structure.md](10-repository-structure.md)).
- Pre-commit hook (lefthook): formats staged files only. Fast (< 5 s); gitleaks and every heavier check run in CI, not in the hook.

## 9. Not built

Planned in earlier drafts and not in the repository: a staging environment beside production on one server; a separate admin client and its dev port 5391; an OpenAPI generation job and the `load` job (k6); the compose profiles `observability` (Prometheus, Grafana, Loki) and the metrics port 9464 with ready-made dashboards; the alert rules (app down, 5xx rate, draw latency, backup age, certificate expiry); the metrics `sbr_chat_messages_total`, `sbr_ws_connections`, `sbr_draw_latency_seconds` and the others of the first list; a Sentry-protocol error DSN; the weekly base-image rebuild; the master key and session pepper of §5.
