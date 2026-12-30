# 05 — API Design

> Part of the Seasonal Bingo Royale specification. Index: [README](README.md). Realtime messages: [06-realtime-architecture.md](06-realtime-architecture.md).
>
> Status of 2026-12-30: this page lists the API **as built** (the routes under `apps/server/src/http/routes/`, the shapes in `packages/contracts/src/http/`). What was planned and is not served is in §6.

## 1. Conventions

- Base path `/api/v1`. The admin API is under `/api/v1/admin` (admin session and the route's permission required).
- JSON only, UTF-8. The server validates every request body with zod; the shapes the client also reads are zod schemas in `packages/contracts/src/http/` and `view/`.
- Errors: a JSON body `{ code }` with a stable machine code (§5); clients map codes to texts and never parse a message. No stack traces.
- Pagination: cursor based where a list is long (`?cursor=<opaque>`, the answer carries `nextCursor`): the leaderboards.
- Auth: the session cookie, plus `X-CSRF-Token` on every write (03 §8).
- Rate limits: 429 `RATE_LIMITED` with `Retry-After`; API answers carry `X-RateLimit-Limit`.
- Versioning: a breaking change goes to `/api/v2`.

Commands (state change) and queries (read) are separate handlers in `application/`.

## 2. Public / player endpoints

### 2.1 Session and auth

In `website` mode (D37) `/auth/register`, `/auth/login`, the password routes and `/dev/sign-in` answer 404; `/session` adds `authMode` (`local` or `website`) and, in website mode, `signInPath` (the route the sign-in button opens).

| Method | Path | Purpose | Auth |
|---|---|---|---|
| GET | `/session` | Current session, account summary, permissions, CSRF token, feature flags, `authMode` (D37), `serverTime` (the server's clock in ms; countdowns count on it) | any |
| POST | `/auth/register` | Create local account | none, rate-limited |
| POST | `/auth/login` | E-mail + password → session (a local admin's session has no rights until its second step, `/auth/2fa/*`) | none |
| POST | `/auth/2fa/enrol` | As built (D60): the waiting session of a local admin gets a new secret with its QR code (SVG) and link, while no factor is confirmed | session (second step open) |
| POST | `/auth/2fa/confirm` | `{ code }` → the factor goes live, `{ recoveryCodes }` (ten, shown once); 400 `TWO_FACTOR_FAILED`; 429 past five tries | session (second step open) |
| POST | `/auth/2fa/verify` | `{ code }` or `{ recoveryCode }` → 204, the session gets its rights; 400 `TWO_FACTOR_FAILED`; 429 past five tries. `/session` says `twoFactor: 'enrol' \| 'code' \| null` | session (second step open) |
| POST | `/auth/logout` | End current session | session |
| POST | `/auth/password-reset` | Request the reset mail `{ email }` (always 202; 429 past the limits; standalone with SMTP only, else 404; D60) | none |
| POST | `/auth/password-reset/complete` | `{ token, password }` → 204, every session of the account ended; 400 `RESET_INVALID` or `PASSWORD_WEAK` | none |
| POST | `/auth/guest` | Guest session (if enabled) | none |
| POST | `/dev/sign-in` | Development builds only: `{ as }` with `host` or `player-1` … `player-3` signs in as `dev-host` (organizer) or `dev-player-N`, created on first use; absent in production | none |
| DELETE | `/dev/load-accounts` | Development builds only: removes the load check's accounts (`dev-load-NNN`) with their sessions and roles; outside any session, so without a CSRF token; absent in production | none |
| GET | `<base>/auth/website?next=` | Website mode only (D37, 07 §2.3): reads the identity headers the website's proxy set (trusted peer only), finds or creates the account, starts the game session and redirects to `next` (a same-origin path under the base path, else the base path; D43); 404 in local mode, 403 from an untrusted peer, without the proxy secret `X-Sbr-Proxy-Secret` or without the id/name headers. Outside `/api/v1`, because the website's proxy protects exactly this path | the website's proxy |
| GET | `<base>/auth/website/login?next=` | Website mode only (D43): where the proxy sends a visitor the website refused; 302 to `SBR_WEBSITE_LOGIN_PATH` + the URL-encoded `<base>/auth/website?next=<URL-encoded page>` (`next` checked as above); 404 in local mode | public |
| POST | `/auth/2fa/step-up` | `{ code }` or `{ recoveryCode }`: the recent second step an admin's save of technical settings needs (03 §3) | admin session |

### 2.2 Profile

| Method | Path | Purpose |
|---|---|---|
| GET | `/me/export` | The caller's own data as a JSON download (account with e-mail and roles, matches, league entries and awards, badges); 401 `SIGN_IN_REQUIRED` without an account |
| DELETE | `/me` | Delete the account: `{ password }`; in website mode `{ displayName }`, typed exactly (D42); refused: 403 `PASSWORD_REQUIRED` / `NAME_REQUIRED` |
| GET | `/players/:displayName` | Public profile: matches played, wins, best placement and Season Completes over the finished matches without bots (D29), the badges and the last 10 finished matches with place, player count and `league` (`counted`, or why not: `switchOff`, `bots`, `notVerified`, `tooFewPlayers`); case-insensitive; 404 for an unknown name |

### 2.3 Matches

`GET /matches/:code` answers the match detail: title, game type, mode, status, `minPlayers`, the ruleset summary (public part), the stage plan (royale) or prize list (classic types), `countsForLeaderboard`, player count, seed commitment, seed (after the end), `youHost` (the signed-in account created the match and may run it; the same field in every match summary, e.g. the lobby list), `nextRoundAt` (when the next round starts during the pause after a round and its cut; recorded in the event log, so it survives a restart; null outside that pause), `nextDrawAt` (when Draw next unlocks, D13; null before a round's first draw), `waitingForHost` (the match waits for its host to start the next round, D14), `startsAt` (the end of the running 10-second countdown; null before it runs), `full` (every place is taken: the lobby card, the waiting room, the console and “My matches” say “Full” and offer no Join, Watch stays), `tooFewAtStart` (the automatic start of a set time found fewer than 2 players; the match waits for its host, D16), `startHeld` (maintenance holds a start that is due, D22), `lobbyClosesAt` (when an asynchronous lobby starts or closes: its announced start time, else 24 h after creation, D31, D33, D34; null for realtime), `quietUntil` (when the quiet hours the match is in end, else null), `settings.quietHours` and `settings.timeZone`.

Manual marks go over the socket (low latency); `POST /matches/:code/marks` is the same validation for a client without a socket.

### 2.3a The match routes

Base `/api/v1`, session cookie, `X-CSRF-Token` on every write. The host's routes live under the match.

| Method | Path | Body | Who |
|---|---|---|---|
| GET | `/matches` | — | anyone: open and running matches, and those ended in the last day; for a signed-in caller also `mine`, their matches not over (D39; empty for a guest), in the same answer so the lobby's cards and “My matches” agree (status, countdown and `full` taken from the card) |
| POST | `/matches` | `{ title, gameType, mode?, quietHours?, timeZone?, prizes?, drawMode, drawIntervalMs?, missedNumbers, countsForLeaderboard?, maxPlayers, roundPause?, startRule? }`; `prizes` at most 20 keys of 1–32 characters (`PrizeKeySchema`, `MAX_PRIZES` in `packages/contracts`), else 400 `VALIDATION_FAILED`; `mode: "async"` (royale only, else 422 `ASYNC_ROYALE_ONLY`) takes the `royale-async` ruleset: `drawIntervalMs` kept within 1 min – 24 h (default 15 min), automatic marking, `quietHours` `{ startHour, endHour }` (whole hours; left out: the ruleset's 00–07; `null`: none) read in `timeZone` (an IANA name, else 400; left out: UTC) | `match.create` |
| GET | `/matches/:code` | — | anyone: the detail above |
| GET | `/matches/:code/state?since=` | — | anyone: the view the client folds; a viewer's own cards only; `since` gives a delta; during the pause after a royale round `view.recaps` holds that round's recap (D20, `RoundRecap` in `packages/contracts`), the same for every viewer ; since 2026-11-04 a screen fetches it only to load, after a (re)connect and on a gap: every step after that comes as live frames (06 §4, §8) |
| POST | `/matches/:code/join` | `{}` | `match.join` |
| GET | `/matches/:code/away-summary` | — | a player of the match: `{ summary }`, "While you were away" (`AwaySummary` in `packages/contracts`, 01 §11) over the events after the player's `last_seen_event_seq` (set to the join's seq on joining), and `seq`, the state's seq it covers; the read changes nothing, the player's seq moves only with `POST …/away-summary/seen { seq }` (204); `summary` is null for a realtime match, when nothing was drawn, cut or ended since, and for anyone not playing; a guest 401 |
| POST | `/matches/:code/marks` | `{ cardIndex, cell }` | `match.join`: the tap without a socket |
| POST | `/matches/:code/start` | `{}` | the match's host (`match.manage`, created it) |
| POST | `/matches/:code/draw-next` | `{}` | the host |
| POST | `/matches/:code/next-round` | `{}` | the host, while the match waits for them (D14) or during a timed pause, which it ends at once (D21) |
| POST | `/matches/:code/draw-mode` | `{ mode: "auto" \| "host", intervalMs? }` | the host |
| POST | `/matches/:code/auto-start` | `{ auto }` | the host, before the start (D16) |
| POST | `/matches/:code/abort` | `{ reason }` | the host |
| POST | `/matches/:code/website` | `{ on }` | the host: show the match on the website while its sign-up is open (D50, website mode) |
| POST | `/matches/:code/bots` · `/matches/:code/dev-system-abort` | `{ upTo }` · `{ reason }` | development builds only |
| POST | `/dev/time-travel` | `{ code, ms }` (up to a week) | development builds only, any session: moves that match's clock `ms` ahead and runs the actions due meanwhile, each at its due time (E2E journey 2, 12 §4); answers `{ actions, now }` |
| GET | `/maintenance` | — | anyone: `{ on, reason }` while `sbr maintenance on` is set (09 §4) |
| GET | `/matches/:code/verify` | — | anyone, once the match has finished or was cancelled: the commitment and the revealed seed (hex), the ruleset, per round the numbers drawn and whether the draw order, the draws and the cards follow from the seed (counted, no account ids), and `verified`; before the end 409 `MATCH_NOT_OVER` (01 §9); its own limit of 20 calls a minute per address (429 `RATE_LIMITED`), since one answer recomputes the whole match; the answer of a match that is over never changes, so it is computed once and kept in memory (the newest 500 matches; calls arriving together share one computation) |

Answers are `{ code }` on error: `VALIDATION_FAILED` (400), `SIGN_IN_REQUIRED` (401), `FORBIDDEN`, `NOT_YOUR_MATCH`, `CSRF_INVALID`, `PASSWORD_REQUIRED` (403), `NOT_FOUND` (404), `MATCH_NOT_IN_LOBBY`, `MATCH_FULL`, `DRAW_MODE_AUTO`, `DRAW_NOT_ALLOWED`, `DRAW_TOO_EARLY`, `NOT_WAITING_FOR_HOST`, `NO_START_TIME`, `MATCH_STARTING`, `MATCH_NOT_OVER`, `QUIET_HOURS` (409), `NOT_ENOUGH_PLAYERS`, `START_TIME_INVALID`, `INVALID_PRIZES`, `ASYNC_ROYALE_ONLY`, `MARK_REJECTED` (422), `JSON_REQUIRED` (415), `RATE_LIMITED` (429), `MAINTENANCE` (503, `sbr maintenance on`; the body adds the operator's `reason`, D22).

### 2.4 Leaderboards

| Method | Path | Purpose |
|---|---|---|
| GET | `/leaderboards` | Active and past periods |
| GET | `/leaderboards/:periodId?cursor=` | Entries (rank, display name, points, wins, Season Completes) |
| GET | `/leaderboards/:periodId/me` | Caller’s row and neighbours (±5) |

Answers typed in `packages/contracts/src/http/leaderboard.ts`. `/leaderboards` lists active periods first (current season, then all-time), then closed seasons; each period carries its `minPlayers`. A board page holds 50 rows ordered by points, wins, Season Completes, then display name (`rank` is shared by players equal on the first three, 1, 2, 2, 4, D28; `/me` gives five rows on either side by position), the caller's row marked `isYou`, `nextCursor` opaque; an unknown or malformed period id is 404 `NOT_FOUND`, a malformed cursor 400 `VALIDATION_FAILED`; `/me` needs an account (401 `SIGN_IN_REQUIRED`). `mine` in `GET /matches` (`packages/contracts/src/http/myMatches.ts`, MY-MATCHES; empty without an account) lists only the caller's own matches in their lobby or running, newest first, read in one query, with `status` and `startsAt` taken from the same answer's match summaries (a match the list has as over is left out): `code`, `title`, `mode`, `status`, `startsAt` (the running countdown's end), `startAt` (an announced start time), `startsWhenFull`, `lobbyClosesAt` (D34), `roundIndex` (the newest round started), `cutsSurvived` and `outInCut` (the cut that put the caller out), and `news` (an asynchronous match whose last event is after the caller's `last_seen_event_seq`: the "new" marker, D54; the away summary's fetch clears it).

### 2.5 Misc

| Method | Path | Purpose |
|---|---|---|
| GET | `/presets` | The presets a host may start a match from (the preset's name and the values its form offers) |
| GET | `/maintenance` | `{ on, reason }` while `sbr maintenance on` is set (09 §4) |
| GET | `/healthz` (liveness) · `/readyz` (readiness: DB, migrations) | Ops (no auth, no details) |
| GET | `/metrics` | Prometheus, for scrapers inside the server only: a request that came through a proxy (it carries `X-Forwarded-For`) gets 404 in every install type; the standalone Caddy and the website snippet also answer 404 for the path |

## 3. Admin endpoints (`/api/v1/admin`)

Every route checks its permission and a fresh admin session; writes are audited with the before/after diff (03 §16) and the saves of technical settings need the recent second step (03 §3). The admin area's screens are docs/concepts/admin-area.md.

| Area | Routes | Permission |
|---|---|---|
| Overview | `GET /overview` (active matches, players, the server) | `admin.view` |
| Maintenance | `POST /maintenance` (`sbr maintenance`'s switch from the admin area) | `maintenance.manage` |
| Matches | `POST /matches/:code/abort` (an admin's abort, audited as `match.abort`) | `match.abort` |
| Test rounds | `DELETE /test-rounds/:code`, `DELETE /test-rounds` (hide one or all test rounds; nothing is deleted, the event log is append-only) | `match.abort` |
| Presets | `GET /presets`, `POST /presets/:id` (a save: a new version), `POST /presets/:id/status`, `POST /presets/:id/duplicate` | `settings.edit` |
| Screens and texts, League, Technical | `GET` and `POST /screens`, `/league`, `/technical` (a save creates a version; `GET` needs `admin.view`) | `settings.edit`; technical: `technical.edit` standalone, `settings.edit` in website mode |
| League corrections | `POST /league/corrections` (`{ account, delta, reason }`) | `league.correct` |
| Switches | `POST /switches` (the website switches: Coming soon, May test) | `settings.edit` |
| History | `GET /history` (`admin.view`), `POST /history/:id/undo` (a version restored as a new one) | `settings.edit`; a technical version: as its save |
| Accounts | `GET /accounts` (the e-mail only with `accounts.email`), `POST /accounts/:id/role`, `/lock`, `/reset-2fa`, `/end-sessions` | `accounts.manage`; the `game_admin` role: `admins.manage`; reset-2fa: `twofactor.reset` |

## 4. Payloads

The shapes the client reads are the zod schemas in `packages/contracts/src/http/` and `packages/contracts/src/view/` (the view the client folds from `GET /matches/:code/state`); they are the one source, so no example is repeated here.

## 5. Error codes

The server sends these (a `{ code }` body, with the status given; the codes are set in the route files): `VALIDATION_FAILED` (400), `SIGN_IN_REQUIRED` (401), `LOGIN_FAILED` (401, the uniform sign-in answer), `PASSWORD_WEAK` (400), `TWO_FACTOR_FAILED` (400), `RESET_INVALID` (400), `FORBIDDEN`, `NOT_YOUR_MATCH`, `CSRF_INVALID`, `PASSWORD_REQUIRED` and `NAME_REQUIRED` (403, account deletion), `EMAIL_NOT_VERIFIED` (403, with verification on), `UNTRUSTED_PROXY` (403, website sign-in not from the website's proxy with its secret), `NO_WEBSITE_USER` (403, the proxy named no user), `ACCOUNT_SUSPENDED` (403), `NOT_FOUND` (404), the match codes of §2.3a (`MATCH_NOT_IN_LOBBY`, `MATCH_FULL`, …, 409 and 422), `MARK_REJECTED` (422, and the socket's answer), `JSON_REQUIRED` (415), `RATE_LIMITED` (429), `MAINTENANCE` (503 with the reason).

Development routes (`SBR_DEV=1`, never in production): `POST /api/v1/dev/sign-in`, `DELETE /api/v1/dev/load-accounts`, `POST /api/v1/dev/time-travel`, `POST` and `DELETE /api/v1/dev/demo-league`, `POST /api/v1/dev/demo-match` (whoever may start a match; docs/concepts/played-match.md), `POST /dev/quicktest`.

## 6. Not built

Planned in earlier drafts and not served: an OpenAPI document (`/openapi.json`), problem+json errors, `Idempotency-Key`, RateLimit draft headers; the OIDC and JWT handoff routes (`/auth/oidc/*`, `/auth/handoff`, `/auth/embed/refresh`); `/auth/verify-email`; `/me/sessions`, `/me/2fa/*`, `GET` and `PATCH /me`, `/me/matches`; `/matches/:code/leave`, `/standings`, `/replay`; chat, notification, Web Push, `/config/public` and `/assets` routes; the admin routes for rulesets, patterns, match series, identity providers, embed origins, moderation, uploads, audit export and abuse alerts, the ruleset simulation (`POST /ruleset-versions/:id/simulate`), and the admin match routes `/admin/matches` (create, edit, start, kick, draw). The host's routes are those of §2.3a; the settings are the admin area's documents.
