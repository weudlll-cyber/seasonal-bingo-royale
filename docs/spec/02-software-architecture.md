# 02 — Software Architecture Document

> Part of the Seasonal Bingo Royale specification. Index: [README](README.md).
>
> Status of 2026-12-30: each section says **Built** or **Not built**, checked against the code. What is not built is collected in §10.

## 1. Architectural drivers

Built, except the Redis adapter of the second row (§8).

| Driver | Consequence |
|---|---|
| ~200 concurrent players at launch, one VPS | A **modular monolith** in one Node.js process is enough and is the simplest thing to operate. No microservices. |
| Future Kubernetes / cloud | The process is stateless apart from the database; in-process state (match timers, socket rooms, rate limits) sits behind ports with a Redis-backed adapter planned for scale-out (§8). |
| Server-authoritative game | All game rules run on the server in a pure domain layer. The client renders state and sends intents only. |
| Configurable without code | Rules are data (rulesets) validated by schemas; the domain receives a typed, validated ruleset value. |
| Standalone and embeddable | Identity is a port with adapters: local accounts (standalone) and the website proxy headers (website installs, D37). The player client runs as its own site and inside the website (07). |
| Strict code quality (Clean/Hexagonal, small files) | Layered packages with dependency rules enforced by lint, file-size limits, mandatory file headers. |

## 2. System context

Built.

```
                   ┌──────────────────────────────┐
  Player browser ──►  Caddy or the website's proxy │
  Admin browser  ──►  (TLS, HTTP/2, limits)        │
                   └──────────────┬───────────────┘
                                  │ HTTP + WebSocket (internal network)
                   ┌──────────────▼───────────────┐
                   │  bingo-server (Node.js)       │
                   │  HTTP API · WS gateway ·      │
                   │  match engine · scheduler     │
                   └──────┬───────────────┬────────┘
                          │               │
                 ┌────────▼──────┐  ┌─────▼─────────┐
                 │ PostgreSQL 17 │  │ SMTP relay    │
                 └───────────────┘  │ (reset mail)  │
                                    └───────────────┘
```

## 3. Layers (hexagonal)

Built.

```
packages/domain        Pure TypeScript. Entities, value objects, rules, domain events.
                       No I/O, no clock, no randomness except injected. 100 % unit-testable.
packages/application   Use cases (commands + queries), ports (interfaces), DTOs.
                       Orchestrates domain + ports. No framework imports.
packages/contracts     Zod schemas + inferred types shared by server and clients:
                       HTTP DTOs, WS messages, ruleset schema. The single source of truth for shapes.
apps/server            Adapters: HTTP (Fastify), WS gateway (Socket.IO), Postgres repositories (node-postgres `pg`, parameterized SQL),
                       identity adapters, scheduler, mailer, composition root.
apps/web               Player client and admin area (React, one bundle). Talks only through contracts.
```

**Dependency rule:** `domain ← application ← server`; `contracts` may be imported by `application`, `server` and `web`; `domain` imports nothing from the repo except its own files. Enforced with `eslint-plugin-boundaries` in lint (CI).

## 4. Bounded contexts

Built: the five contexts below. Not built: Chat & Moderation and Notification (the game has no chat of its own, D55; reset mail only, no push, D54).

| Context | Responsibility | Key aggregates |
|---|---|---|
| **Identity & Access** | Accounts, sessions, external identities, roles, permissions, 2FA. | `Account`, `Session`, `ExternalIdentity`, `RoleAssignment` |
| **Configuration** | Presets (rulesets), season effects, system settings: versioned documents. | `Ruleset` (versioned), `SettingsDocument` |
| **Match** | Lobby, stages, rounds, cards, draws, marks, scoring, cuts, final ranking. | `Match` (aggregate root), `Round`, `Card`, `PlayerEntry` |
| **Leaderboard** | League points, season boards, all-time board, badges. | `LeaderboardPeriod`, `LeagueEntry`, `Badge` |
| **Audit** | Append-only security and admin log. | `AuditEntry` |

Committed match events go over an in-process bus (`MatchEventBus`, `apps/server/src/match/eventBus.ts`) to the WebSocket gateway, which fans them out to the match room.

## 5. The match engine

Built (the commands, the log and snapshots, the scheduler, the per-match queue).

### 5.1 Model

- `Match` is the aggregate root. It owns `PlayerEntry` list, current stage/round pointer, frozen `RulesetSnapshot`, `seedCommitment`.
- All state changes happen through **commands** that return **domain events**:

```
openLobby, joinMatch, leaveMatch, startMatch, startRound, drawNext,
markCell(manual), autoMarkMissed, closeSpeedWindow, endRound, applyCut, startStage, finishMatch, abortMatch
```

- The domain function signature pattern is `decide(state, command) -> events[]` and `evolve(state, event) -> state` (functional core). `autoMarkMissed` is issued by the scheduler when the missed-number delay after a draw has passed (01 §6); `closeSpeedWindow` when the speed window of the latest draw closes, after which `endRound` may end the round (01 §5, §6). The clock is not an input of `decide`; a command that needs a time carries it, and all randomness comes from the seed in the state.

### 5.2 Persistence: event log + snapshot

- Every match event is appended to `match_events` (append-only, ordered by `seq`) in the same transaction that updates the `matches` row’s `version` (optimistic concurrency).
- Read models (current standings, per-player card state, round summaries) are projected synchronously in the same transaction for v1. This is the **CQRS** split: commands go through the aggregate; queries read projection tables.
- Recovery: on restart, a match is rebuilt from its latest snapshot (taken with a draw at least 25 events after the previous one: at most one per draw, so 200 tapping players do not write several per draw) plus the tail of events. This also powers “While you were away” and the post-match replay.

### 5.3 Scheduling

- The scheduler is a port `MatchClock` with the DB-backed adapter `PgScheduler`: every pending timed action is a row in `scheduled_actions` (`match_id`, `kind`, `due_at`, `lease_until`).
- A single loop polls due rows every 250 ms in realtime matches’ presence, every 5 s otherwise, claims them with `FOR UPDATE SKIP LOCKED`, and executes the command. This is restart-safe and already safe for multiple instances.
- The loop also wakes at the due time of each action its own instance schedules, so a timed draw and its window close do not each wait for the next poll (2026-12-08: the polls added up to 0.2 to 0.3 s per draw and the draws came later than the set interval, D12). The poll stays for rows another instance wrote.
- An action that fails or is cut short by a crash stays pending and runs again, so every action derives its next step from the match state instead of from what it just produced: a round's end and its cut are one batch (one transaction); a window close that finds its round ended but nothing after it (no next stage, finish or pause) does that step; a round start without a first timed draw schedules it; re-scheduling replaces the pending action of that kind instead of adding one. At start-up the server does the same for every running match before the loop begins (`MatchEngine.recover`).
- Realtime precision target: draw fires within 300 ms of `due_at` (p95).

### 5.4 Concurrency

- One command per match at a time: commands for a match are serialized through a per-match in-process queue, and the DB `version` check is the safety net.
- Manual marks are the only high-frequency player command. They do not touch the aggregate row: they are validated against the projected card state and the drawn-set, recorded in `marks`, and folded into the score at the next draw or at window close. This keeps 200 players × taps off the hot lock.

## 6. Configuration model

Built; the admin area (docs/concepts/admin-area.md) is its screen.

- **Ruleset** = one JSON document validated by the `RulesetSchema` (zod, in `contracts`), kept as a preset. Versioned: a save creates a new version. Running matches keep the version they were opened with.
- **System settings** (technical, screens and texts, league and others) = separate typed documents, also versioned with an audit trail, effective immediately after the save.
- Defaults live in `packages/contracts/src/config/defaults/`; a fresh install seeds version 1 from them.

## 7. Cross-cutting concerns

Built, except where a row says otherwise.

| Concern | Approach |
|---|---|
| Validation | Zod at every boundary (HTTP body/query, WS message, config). Domain receives branded, validated types only. |
| Errors | The application returns typed refusals; adapters map them to the HTTP error body of 05 §2 or a socket answer. |
| Time | `Clock` port; tests use a fake clock. |
| Randomness | `Drbg` port seeded per match; `SecureRandom` port (crypto.randomBytes) for tokens. |
| Logging | Pino, structured JSON, request ID + match ID + account ID (pseudonymous). No secrets, no message bodies at info level. |
| i18n | English only. |
| IDs | Random UUIDs (`gen_random_uuid()`, `randomUUID`) for entities; public match codes are short slugs. |

## 8. Scale path

Not built (a plan; the ports that hold in-process state name their Redis adapter).

| Step | Trigger | Change |
|---|---|---|
| 0 (v1) | ≤ ~500 concurrent | One process, Postgres, in-process bus/caches. |
| 1 | CPU > 60 % sustained or > 500 concurrent | Add Redis: Socket.IO Redis adapter, Redis rate-limit store, Redis pub/sub for the event bus fan-out. Run 2+ app instances behind Caddy with sticky sessions. Match command serialization moves to a per-match lease (`scheduled_actions` already supports it). |
| 2 | Multiple hosts | Kubernetes: app Deployment (HPA), managed Postgres, Redis, object storage (S3-compatible) replacing the uploads volume. |

Every v1 port that holds in-process state names its future Redis adapter in its header comment, so step 1 is adapter work only.

## 9. Technology decisions

Built as listed; the rows marked *not built* are options.

| Area | Choice | Rationale | Rejected alternatives |
|---|---|---|---|
| Language | **TypeScript 5 (strict)** everywhere | Strong typing across server, clients and shared contracts; one language for CC and for reviewers. | Plain JS (no types), Go/Rust server (two languages, slower iteration). |
| Runtime | **Node.js 22 LTS** | Mature, excellent WebSocket ecosystem, LTS until 2027. | Bun/Deno (younger ops story). |
| HTTP framework | **Fastify 5** | Schema-first, fast, first-class TS, built-in hooks for auth and rate limit, good security plugins (helmet, cookie, csrf). | Express (no schema layer, slower), NestJS (heavy, decorators hide flow). |
| Realtime | **Socket.IO 4** | Rooms, acknowledgements, reconnection (state recovery is off since 2026-12-25, 03 §3), Redis adapter for scale-out, works through restrictive networks. | Raw `ws` (would need to rebuild rooms/reconnect), SSE (one-directional). |
| Database | **PostgreSQL 17** | Transactions + `SKIP LOCKED` scheduling, JSONB for rulesets, row-level safety, standard on every host and every managed cloud — needed for the Kubernetes/cloud requirement. | SQLite (single-node only; would force a migration later), MongoDB (weaker transactional guarantees for scoring). |
| Data access | **node-postgres (`pg`) with parameterized SQL, and an own migration runner** (built; replaced the planned Drizzle ORM + drizzle-kit) | Parameterized by construction, plain SQL migrations reviewable in PRs, checksummed so an applied migration cannot change (`apps/server/src/db/migrator.ts`); no ORM layer to learn or upgrade. | Prisma (heavy engine binary, weaker raw SQL), raw `pg` (no types). |
| Cache | **In-process** (v1), Redis 7 (scale step 1, *not built*) | At 200 players a second service adds operations without benefit. | Redis from day one. |
| Frontend | **React 19 + Vite + TypeScript**, plain CSS files on the kit's tokens. (TanStack Query, Zustand, CSS Modules and Motion were planned and are *not built*.) | Same family as the owner’s other projects, fast builds, small runtime. | Next.js (SSR not needed for a game client, more server surface). |
| Admin panel | **A menu item of the game** (`apps/web`), forms from the same zod schemas the server validates (docs/concepts/admin-area.md). A separate app with React Hook Form was planned and is *not built*. | One bundle and one CSP; the schemas are shared. | Off-the-shelf admin (React-Admin/AdminJS: generic, harder to secure, another dependency tree). |
| Authentication | **Own session layer** (opaque session ID in httpOnly cookie, server-side session table), **argon2id** passwords, **TOTP** 2FA, The website's proxy headers for website installs (07). (openid-client and jose were planned for OIDC and a JWT handoff and are *not built*.) | Opaque sessions are revocable instantly. | JWT access tokens in localStorage (XSS-exfiltratable, not revocable), Auth0/Clerk (external dependency for a self-hosted product). |
| Reverse proxy | **Caddy 2** | Automatic TLS, HTTP/3, simple config, rate-limit module. | nginx (manual cert management). |
| Logging | **Pino** → stdout → Docker log driver; optional **Loki** | Fast JSON logging; no agent required on a single VPS. | Winston (slower), ELK (too heavy). |
| Monitoring | **Prometheus metrics** endpoint (prom-client), **Grafana** optional, **Uptime Kuma** (or any external checker) for outside monitoring, **Sentry-compatible** error reporting optional (GlitchTip self-hosted) | Standard, self-hostable, works on one VPS and in Kubernetes. | Datadog/New Relic (cost, data leaves the server). |
| Testing | **Vitest** (unit/integration), **fast-check** (property tests), **Testcontainers** (Postgres), **Playwright** (E2E), **OWASP ZAP** baseline (DAST); a k6 load test was planned and is *not built* | One runner for all TS code; property tests fit a rules engine. | Jest (slower with ESM/TS). |
| Package manager | **pnpm workspaces** | Strict dependency isolation, fast, lockfile integrity. | npm workspaces (hoisting hides missing deps). |
| CI/CD | **GitHub Actions**, **GHCR** images, **Renovate** or Dependabot, **CodeQL**, **gitleaks**, **Trivy**, **osv-scanner**, **CycloneDX SBOM** | All free for the repo, standard, pinned by SHA. | Self-hosted CI (more to run). |
| Containers | **Docker** multi-stage, distroless/`node:22-alpine` runtime, non-root | Small attack surface, same image for all environments. | — |

## 10. Not built

Planned in earlier drafts and not in the code: a separate admin app (`apps/admin`) and a loader app (`apps/embed-loader`); the contexts Chat & Moderation and Notification; an uploads volume and object storage; OIDC and a JWT handoff (`openid-client`, `jose`); TanStack Query, Zustand, CSS Modules and Motion in the client; React Hook Form; the Redis adapters and the scale steps 1 and 2 of §8.
