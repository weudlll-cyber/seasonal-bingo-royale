# 03 — Security Architecture

> Part of the Seasonal Bingo Royale specification. Index: [README](README.md). Threats and their mapping to these controls: [13-threat-model.md](13-threat-model.md).
>
> Status of 2026-12-30: each section says **Built** or **Not built**, checked against the code; what is not built is collected in §20.

## 1. Principles

1. **Server authoritative.** The client is a renderer. It sends intents (join, mark, the host's draw and round controls); every rule, score, draw and ranking is decided on the server.
2. **Zero trust between components.** Every request is authenticated and authorized on its own — including WebSocket messages, internal admin calls and embedded clients. Network position grants nothing.
3. **Least privilege.** Fine-grained permissions; admin powers split across roles; the app’s DB user cannot alter schema or read audit secrets.
4. **Secure by default.** Every security setting ships with its safe value; the admin can tighten freely but loosening a hardened control needs `super_admin` and is audited.
5. **Defense in depth.** Proxy limits, app limits, schema validation, DB constraints.
6. **Nothing of value to steal.** No payments, no wallets, no stake (see [01-game-design.md](01-game-design.md) §1.1). Personal data is minimized to what accounts need.

Alignment target: **OWASP ASVS 5.0 Level 2** for the whole application, Level 3 for authentication, session management and admin functions. The OWASP Top 10 (2021/2025) mapping is in §17.

## 2. Identity and authentication

Built, except the items marked *not built*.

### 2.1 Standalone (local accounts)

- Registration: e-mail + display name + password. E-mail verification for league points only with `SBR_FEATURE_EMAIL_VERIFICATION` on (configurable; off by default since D59, 2026-11-06; the other protections of §11 stay).
- Passwords: **argon2id** (m=64 MiB, t=3, p=1; parameters stored per hash for upgrades). Minimum length 12, maximum 128, checked against a bundled top-100k breached-password list (offline, no external call). No composition rules.
- Login responses are uniform (“invalid e-mail or password”) and constant-time to prevent account enumeration; registration and password-reset flows also never reveal whether an e-mail exists.
- Known trade-off until e-mail verification is built: registration answers 409 `REGISTRATION_FAILED` when the e-mail **or** the display name is taken. It does not say which, but with a free display name the answer reveals that the e-mail exists. The registration limit (5 an hour per IP, §13) slows probing. With verification, registration will always answer “check your e-mail” and send the notice to the address itself.
- Password reset: single-use token, 32 random bytes, stored as SHA-256 hash, valid 1 hour (as built, D60, 2026-11-06), invalidates all sessions and every other open reset token on success; the request answers the same whether or not the e-mail exists and is limited per address (10 an hour) and per e-mail (3 an hour); standalone installs with SMTP settings only (`SBR_SMTP_*`; otherwise the routes do not exist and `sbr status` says so). Mail goes out through nodemailer (MIT-0, 2026-11-06): port 465 implicit TLS, else STARTTLS when offered; with an SMTP user the login needs TLS.
- **2FA (TOTP, RFC 6238)**: optional for players; **mandatory for all admin roles** in standalone installs (no setting). Ten single-use recovery codes, stored hashed.
  - As built (D60, 2026-11-06): in standalone installs every account with an admin role (and a password) gets no rights after its password until its second step: the first sign-in enrols (QR code and key; the first code makes it live and shows ten recovery codes once, only their keyed hash stored: HMAC-SHA-256 under the install's recovery key), later sign-ins take a 30-second, 6-digit code (one step either side; never a step at or before the last used) or an unused recovery code. The secret is sealed with the install's secret key (AES-256-GCM, bound to the account). Five wrong answers per session in 15 minutes, then 429. `sbr admin reset-2fa <display name>` removes the factor and the codes and ends the account's sessions. No player 2FA (*not built*); website installs never (the website does its own 2FA).
- Passkeys (WebAuthn): *not built*.

### 2.2 Integrated mode

See [07-integration-architecture.md](07-integration-architecture.md). Summary: inside the Seasonal Entertainment website the game runs in `website` mode (`SBR_AUTH_MODE=website`, **D37**): players sign in only through the website login, delivered by the website's proxy as request headers to one route (`GET <base>/auth/website`, 07 §2.3); OIDC and a signed JWT handoff are *not built* (07 §10). External identities map to local accounts by `(issuer, subject)`, never by e-mail alone.

- **Header trust (D37):** the identity headers (`X-Acting-User-Id`, `X-Acting-User`, `X-Acting-User-Roles`, `X-Acting-User-Email-Verified`; names configurable) are read on that one route only, only in `website` mode, only when the TCP peer is in `SBR_TRUSTED_PROXIES` and only with the proxy secret in `X-Sbr-Proxy-Secret` (generated by the installer, constant-time compare); a request with such headers from any other peer or without the secret is refused (403, nobody signed in), so another process on the server cannot name a user either, and no other route reads them. The proxy route file the installer writes (0600) clears client-sent `X-Acting-User*` and `X-Sbr-Proxy-Secret` headers, asks the website for exactly that route and adds the secret after that call, never sending it to the website.
- **Roles from the website (D41, D46):** `X-Acting-User-Can-Host: true` (the website's permission to host this game, kept per game on the website since 2026-11-09; admins always) → `organizer`, `admin` → `game_admin`; the website role `organiser` alone grants nothing in the game (owner, 2026-11-09); recomputed at every sign-in; `super_admin` is never granted by mapping (07 §2.1).
- **What website mode switches off:** registration, password sign-in, password change and reset and the development sign-in answer 404 on the server and are hidden on the client; the sign-in button goes to `<base>/auth/website`, whose proxy sends a visitor who is not signed in through `<base>/auth/website/login` to the website's login and back to the page they wanted (D43; the return path is checked as in 07 §2.3, so it never leads to another site). A website account is deleted by typing its display name instead of a password (D42). No password and no website session ever reach the game; the e-mail address is not stored.
- **Session end:** a website sign-out does not end the game session at once (it lasts as configured, §3); a deleted or locked website account is refused at its next game sign-in, a suspended game account by the route itself.

### 2.3 Guests

Feature flag `SBR_FEATURE_GUESTS` (`apps/server/src/config/features.ts`): a guest gets a temporary session to **watch** matches. Guests cannot join matches or appear on leaderboards. The game has no chat of its own (D55).

## 3. Session management

Built, except the two items marked *not built*.

- After login the server creates a session row and sets a cookie:
  `__Host-sbr_session=<opaque 256-bit id>; Path=/; Secure; HttpOnly; SameSite=Lax` when the game runs at the root of its own host, or
  `__Secure-sbr_session=<id>; Path=<base path>; Secure; HttpOnly; SameSite=Lax` when it runs under a base path such as `/games/bingo` on a host site (the `__Host-` prefix requires `Path=/`).
  The DB stores only `sha256(id)`.
- Idle timeout 7 days for players, 30 minutes for admin sessions; absolute lifetime 30 days / 8 hours; in website mode members and guests 7 days absolute (as in every game of the website, 07 §2.3, 2026-11-09). The cookie's Max-Age is the player's absolute length of the running mode (7 days in website mode, 30 standalone: `giveCookie`, `apps/server/src/http/sessionStart.ts:58-68`), so the browser never keeps a cookie the server has ended; an admin's cookie follows the player length too, and the server ends the session (owner decision of 2026-11-23). A session is an admin session when its account holds `super_admin`, `security_admin`, `game_admin` or `moderator`. Revoked and expired sessions are deleted by the daily retention job.
- Website mode, an ended game session under a signed-in page (as built 2026-11-09): the client takes a 401, or a change's `CSRF_INVALID` (the CSRF check finds no session), as "the game session ended" and goes through the sign-in route (`/games/bingo/auth/website?next=<this page>`). A website admin whose game session idled out (30 minutes) while the website session is valid so lands on the same page, signed in, without a login form; only unsaved input is lost, as after a reload (`e2e/websiteIdle.spec.ts`). A website session that ended too leads to the website's login; a locked account comes back as a guest.
- Session ID rotates on login, privilege change and 2FA completion.
- A WebSocket is authenticated at the handshake and closed when its session ends (06 §2). Intents over the socket do not trust that check alone: every intent (watch, follow, mark and the host's included) re-reads the session with the HTTP checks (revoked, expired, idle-expired, account active, current permissions), so an expired session is refused (`UNAUTHORIZED`, socket closed, its rooms left) and a lost permission (`FORBIDDEN`) counts at once (2026-12-25). Socket.IO connection state recovery is off: it would restore the old rooms and replay packets before the session middleware runs (2026-12-25).
- Admin actions require a **step-up**: re-entering TOTP if the last 2FA check is older than 10 minutes. The History's undo of a technical-settings version follows the rule of saving them (`technical.edit` and the recent step-up standalone; website mode its own, 2026-12-25).
- A read never changes state: "While you were away" is read with GET and acknowledged with a POST that the origin and CSRF checks cover (2026-12-25).
- A list of a user's sessions to see and revoke: *not built* (there is a sign-out and the admin's session end only).
- Embedded clients on a foreign site with an in-memory access token: *not built* (§4).

## 4. Tokens and JWT security

Not built. The game issues and verifies no JWT: players sign in with the opaque session of §3, and website installs with the proxy headers of §2.2 (D37). An embed access token, an inbound JWT handoff (`jose`, `jti` replay cache, JWKS, a rotating signing key) were planned and are not in the code (`jose` is no dependency).

## 5. Authorization (RBAC)

Built (roles in `apps/server/src/auth/sessions.ts`; permissions as rows, migrations 0020 to 0024).

### 5.1 Roles

| Role | Purpose |
|---|---|
| `guest` | Watch. |
| `player` | Play, own profile. |
| `organizer` | Create and run matches from the presets. |
| `game_admin` | The admin area except technical settings and admin accounts: presets, screens and texts, the league and its corrections, maintenance, player accounts. |
| `super_admin` | Role assignment, 2FA policy, break-glass. Should be 1–2 people. |

`security_admin` (folded into `super_admin`) and `moderator` (the game has no chat of its own, D55) are no longer roles of the catalogue: migration 0029 removed their rows unless an account held one; a role someone holds stays and still counts as an admin role for the session lengths (`auth/sessions.ts`).

### 5.2 Permissions

Roles are bundles of permissions; code checks **permissions**, never role names. The permissions that exist (rows of `role_permissions`; the code also checks `match.abort`, `twofactor.reset` and `accounts.email`): `match.join`, `match.create`, `match.manage` (migration 0002), `admin.view`, `maintenance.manage`, `settings.edit`, `league.correct`, `accounts.manage` (`game_admin` and `super_admin`), `technical.edit` and `admins.manage` (`super_admin` only).

### 5.3 Privilege separation rules

- Built: **audit entries cannot be deleted or changed by anyone through the app** (a database trigger, §16).
- Built: the admin area is a menu item of the game (docs/concepts/admin-area.md); every admin API call checks the permission **and** a fresh admin session, and saves of technical settings need the recent second step (§3).
- Built: break-glass is the server-side CLI (`sbr admin create-super`, `sbr admin reset-2fa`), which needs shell access to the host (operator guide).
- Not built: a separate admin bundle with a stricter CSP, a four-eyes rule for granting `super_admin` and a ban on one role holding both a publish and an audit permission (there is no publish step: a save is live for new matches).

## 6. Input handling and injection defense

Built, except where a row says *not built*.

| Threat | Control |
|---|---|
| SQL injection | Parameterized SQL only (`pg` placeholders `$1…`). Raw SQL allowed only in migrations and in a reviewed `sql/` folder with tagged templates. ESLint rule forbids string-concatenated SQL. App DB role has no DDL rights. |
| XSS | React escaping; `dangerouslySetInnerHTML` banned by lint. No HTML from users ever. Strict CSP (§7). Trusted Types: *not built*. |
| Command / path injection | No shell execution from request paths. There are no uploads (§14). |
| Deserialization | JSON only, parsed with size limits, then zod-validated; prototype pollution is prevented by the zod objects and Fastify's default body parser (`onProtoPoisoning` stays at Fastify's default, `error`). |
| Mass assignment | DTOs are explicit zod objects. **As built (owner decision 2026-11-04, audit-3 S7):** unknown request fields are ignored — zod drops them before the handler sees them, so they are never stored or passed on; they are not refused. |
| Open redirect | Post-login redirects only to relative paths or allowlisted origins. |

## 7. Browser security headers

Built (`apps/server/src/http/plugins/securityHeaders.ts`).

Set by the app (Fastify helmet with the kit's `securityHeaderSet`, owner decision of 2026-11-25, K63), checked in CI with a header test:

- `Content-Security-Policy` (player app): `default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data: blob:; connect-src 'self' wss://<host>; frame-ancestors 'self'; base-uri 'none'; form-action 'self'; object-src 'none'`
- The admin area is part of the same app, so it has the same policy (a stricter admin policy with Trusted Types is *not built*).
- `Strict-Transport-Security`: the game sends none; the standalone Caddy and the website's proxy do (§18.1, owner decision of 2026-11-25).
- `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy` denying camera, microphone, geolocation, payment.
- `Cross-Origin-Opener-Policy: same-origin`.

## 8. CSRF

Built, except the last bullet.

- Session cookies are `SameSite=Lax`.
- Every state-changing HTTP request must say where it comes from, and that must be this site (the kit's `writeCheck`, owner decision of 2026-11-25, K60): `Sec-Fetch-Site` is `same-origin` or `none`, an `Origin` has the host the request was made to (`X-Forwarded-Host` only from a trusted proxy's address), and a write naming neither is refused. The token below is a second layer: both must pass. Tools that write to the API send `Origin` (the load check, the rehearsal's scripts); the development routes without a session (`noCsrf`) are exempt.
- Every state-changing HTTP request additionally requires the header `X-CSRF-Token`, a per-session token returned by `GET /api/v1/session` (synchronizer token, compared constant-time). The calls that create the first session (register, login, guest, and the development-only quick sign-in) have no token yet; they accept only `application/json` bodies, which a cross-site form cannot send.
- WebSocket handshakes verify `Origin` against the configured origins (there is no embed allowlist).
- Embedded clients with bearer tokens: *not built*.

## 9. Cryptography, secrets, encryption

Built as marked.

- **In transit:** TLS 1.2+ (1.3 preferred) terminated at Caddy or the website's proxy; HSTS there; WebSockets only via `wss://`. Internal hop Caddy → app is on a private Docker network.
- **At rest:**
  - Disk: operators are advised to use an encrypted volume (documented in the operator guide); not enforceable by the app.
  - Field-level: Built: match seeds are sealed at rest with AES-256-GCM under `SBR_SEED_KEY`, which the backups carry (08 §5), and the TOTP secret under the install's secret key (§2.1). *Not built:* a master key `SBR_MASTER_KEY` that wraps data keys, key IDs for rotation, OIDC client secrets and a signing key (none exist).
  - Backups are encrypted with **age** before leaving the server (§15).
- **Secrets:** only in environment variables loaded from `/etc/sbr/sbr.env` (mode 0600, owner root) or Docker secrets; generated by the install script with a CSPRNG. Never in the repo, the image, logs or the admin UI. `gitleaks` blocks commits containing secrets.
- **Match seeds** are decrypted only inside the draw use case; no API returns them before the match has finished.
- **As built (match secrets at rest):** the seed column `seed_enc` and, inside the stored event log and snapshots, every seed and every round's draw order are sealed with AES-256-GCM under `SBR_SEED_KEY`, with the match id as additional authenticated data, so a sealed value copied into another match's row does not open (event encoding version 3 and `seed_enc_version = 3`, `apps/server/src/match/codec.ts`). What was stored before stays readable and is never rewritten: version 2 (sealed without the match id) and events without `$v` (plain). Decoding is strict: an unknown version, a plain secret where a seal is required, a seal where none may be, and a marker object (`$sealed`, `$bytes`) with other fields or a non-base64 value are refused. A key that does not open the stored secrets stops the server at startup. Key IDs and a wrapped data key for rotation are not built yet.

## 10. SSRF prevention

Built in the only way it applies: the server makes outbound requests to one fixed address from its own configuration (the SMTP relay for the reset mail, and in website mode the website's authorize endpoint and account feed, both set by the installer), and none to an address a user or an admin can type. Not built: a `SafeHttpClient` with an allowlist, DNS checks and redirect limits; it has nothing to guard, because there is no OIDC discovery, JWKS, web push, link preview or upload fetch.

## 11. Game integrity, anti-cheat, leaderboard protection

Built, except the rows marked *not built*.

| Attack | Control |
|---|---|
| Client claims a mark on an undrawn number | Server validates every mark against the drawn set and the card; invalid marks are rejected and counted (abuse signal). |
| Client invents score or pattern | Client never sends scores or patterns. The server derives everything. |
| Speed-bonus manipulation (fake timestamps) | Speed is measured with server receive time minus server draw time. Clock data from the client is ignored. |
| Predicting draws | Draws come from the committed per-match seed (CSPRNG 256 bit); not derivable from public data; seed published only after the match. |
| Admin tampering with a running match | Match is frozen to a ruleset version; seed is encrypted and never shown during the match; an admin's abort of a match is audited (`match.abort`) and shown on the public match page (“aborted by staff”). There is no kick. |
| Multi-accounting to farm league points | Built: rate limits on account creation per address; league points only from matches with at least the league's minimum number of distinct players (`packages/application/src/leaderboard/leaguePoints.ts`, the league settings), and none from a match with a bot; e-mail verification for league points when `SBR_FEATURE_EMAIL_VERIFICATION` is on (§2.1). *Not built:* same-device and same-address heuristics. |
| Collusion / bots | No player-to-player interaction affects others’ scores, so collusion gains little. Bot signals feeding an abuse score: *not built*. |
| Seeing other players' cards | A player still in the match never receives another player's card. The cards of players still in go only to players out of the match and to spectators (D24, [06](06-realtime-architecture.md) §8), without seed, draw order or undrawn numbers; tested against a player still in. |
| Replay of WS messages | Every client intent carries a per-socket monotonic `seq`; duplicates or out-of-order intents are dropped. Marks are idempotent by `(round, card, cell)`. |
| Leaderboard writes | Only the Leaderboard context writes league entries, when a match finishes. Manual corrections are a separate permission (`league.correct`), require a reason, are audited and appear as visible adjustments (`league_corrections`, migration 0022). |

## 12. Chat safety

Not built: the game has no chat of its own (D55), so there is no profanity filter, spam control, mute, report queue or moderator role.

## 13. Rate limiting, brute force, DDoS

Built (layer 2 in `apps/server/src/auth/rateLimit.ts`, the values in the technical settings); layer 1 is the proxy's.

**Layer 1 – Caddy:** per-IP connection limit and request rate (default 30 req/s burst 60), request body max 1 MiB, header timeout 10 s, WebSocket connection cap per IP (default 10).

**Layer 2 – application** (token buckets, keys per IP and per account; settings in admin):

| Route class | Default |
|---|---|
| Login | 5 / 15 min per account+IP, 20 / 15 min per IP; **only wrong passwords count** (owner decision of 2026-11-24, kit `FailureBrake`, K46): a braked key is refused before its password is checked, a correct sign-in is never counted, and every check reserves a place on its keys, so failures and checks under way together never exceed the limit (the kit's `reserve`, K92: guesses sent together would otherwise all pass before the first failure is counted); a limit changed in the settings applies at once to the counts already held; then exponential back-off; CAPTCHA-free by design (no third-party CAPTCHA), uses progressive delay instead |
| Registration | 5 / h per IP |
| Password reset | 3 / h per account, 10 / h per IP |
| General API | 120 / min per session |
| "Verify this match" (`GET /matches/:code/verify`) | 20 / min per address; the answer of a match that is over is computed once and cached (newest 500 matches), so repeated calls cost no recomputation |
| WS intents | marks 4 / s, other 10 / s |

Account lockout is **soft** (delay), never a hard lock that an attacker could use to lock out a victim.

**Layer 3 – operator:** the app honours `X-Forwarded-For` only from the configured trusted proxy list. **Not supported for now (owner decision 2026-11-04, audit-3 S3):** a CDN or Cloudflare proxy in front of the game. The game's own Caddy (standalone) does not pass on the visitors' addresses behind a CDN, so every visitor would share the CDN's rate-limit buckets.

**Abuse detection:** *not built* (no abuse score, no alerts). Rejected marks and rate-limit hits are counted as metrics only.

## 14. File uploads

Not built: the game takes no upload (no logo, icon, sound or font upload, no `sharp`, `file-type` or DOMPurify). Branding assets are files of the build.

## 15. Backup, disaster recovery, business continuity

Built (`ops/lib/backup.sh`, the kit's `ops/kit/`).

| Item | Target |
|---|---|
| RPO (max data loss) | 24 h for full backups; 15 min with WAL archiving enabled (optional, *not built*) |
| RTO (max downtime) | 2 h on a fresh VPS using the install script + restore |

- Nightly `pg_dump` (custom format) + the seed key `SBR_SEED_KEY` (§9; without it the restored match secrets cannot be opened) → tarball → `age`-encrypted with the operator’s public key → kept 14 daily / 8 weekly on the server and **pulled to the operator’s own machine** by a documented script (pull, not push: the server holds no credentials to the operator’s machine).
- Restore drill: `sbr restore --drill <file>` restores a backup into a throw-away container, counts what came back and opens one stored sealed seed with the seed key the backup carries ([09](09-deployment-architecture.md) §6); to be run monthly.
- Running matches survive a process restart (event log). A host failure aborts running realtime matches; on restore, async matches resume from the last event and missed draws are performed in order (with a configurable max catch-up).
- Business continuity: the operator guide lists the minimum steps — new VPS, run install script, restore backup, update DNS.

## 16. Audit logging

Built (migration 0020, `apps/server/src/admin/audit.ts`).

- Append-only table `audit_log` (a database trigger blocks UPDATE and DELETE).
- Logged: every admin write with its before/after diff: settings (`settings.change`), league corrections (`league.correct`), a match abort (`match.abort`), test rounds.
- Each entry: time, actor account, actor role set, action, target, diff, request id and a hash chain value (`hash` over `prev_hash` and the entry) for tamper evidence.
- Not built: logging of logins, 2FA changes and session revocations; an IP address per entry; a retention limit (entries are kept); an export.

## 17. OWASP Top 10 mapping

Built as a map of the controls above; the entries for what is not built (A10) read as the reason the control is not needed.

| Category | Primary controls (section) |
|---|---|
| A01 Broken Access Control | Permission checks per route & WS message (5), deny by default, admin isolation (5.3) |
| A02 Cryptographic Failures | TLS, argon2id, AES-GCM field encryption, key rotation (9) |
| A03 Injection | Parameterized SQL, zod validation, CSP (6, 7) |
| A04 Insecure Design | Threat model (13-threat-model), server-authoritative engine (11) |
| A05 Security Misconfiguration | Secure defaults, headers test in CI, hardened container (7, 08-devops) |
| A06 Vulnerable Components | Dependency scanning, Renovate, SBOM (18) |
| A07 Identification & Auth Failures | Rate limits, 2FA, session rotation, breached-password check (2, 3, 13) |
| A08 Software & Data Integrity Failures | Signed images, pinned actions, lockfile, commitment scheme (9, 18, 01 §9) |
| A09 Logging & Monitoring Failures | Audit log, alerts, metrics (16, 08-devops) |
| A10 SSRF | No outbound request to a user-chosen address (10) |

## 18. Supply chain and vulnerability management

Built (CI, `renovate.json`, `SECURITY.md`).

- `pnpm` with committed lockfile; `pnpm install --frozen-lockfile` in CI and images. `minimumReleaseAge` / Renovate stability days = 3 for new versions.
- Renovate (or Dependabot) weekly; security updates immediately.
- CI gates: `pnpm audit --prod` (high+ fails), `osv-scanner`, CodeQL, gitleaks, Trivy image scan (critical/high fails), license check (deny GPL-incompatible with the project license).
- CycloneDX SBOM attached to every release; container images signed with **cosign** (keyless, GitHub OIDC) and the install script verifies the signature before running a new image.
- GitHub Actions pinned by full commit SHA; workflow permissions `contents: read` by default.
- Vulnerability handling: `SECURITY.md` with a private reporting channel (GitHub private vulnerability reporting); triage within 7 days; fix critical within 7 days, high within 30.

### 18.1 Status of the controls

Checked against a production image running in Docker (no development routes) by the nightly OWASP ZAP baseline scan (passive), `pnpm audit`, Trivy and CodeQL (`.github/workflows`).

| Control | Status |
|---|---|
| Lockfile, frozen install, Renovate (3 days), `pnpm audit --prod`, osv-scanner, CodeQL, gitleaks, license check, actions pinned by SHA | done (CI) |
| Trivy image scan | done; CI fails on high/critical with a fix; the runtime stage takes Alpine security fixes (`apk upgrade`) |
| CSP (§7) | done: `default-src 'self'`, `script-src 'self'`, `style-src 'self'` (inline styles only for the development placeholder page), `font-src 'self'`, `img-src 'self' data: blob:`, `base-uri 'none'`, `object-src 'none'`, `form-action 'self'`; `frame-ancestors 'self'` (there is no embed allowlist) |
| HSTS | done behind TLS: the standalone Caddy sends it; a website install relies on the website's proxy: it sends `Strict-Transport-Security: max-age=31536000; includeSubDomains` (no `preload`) for every route of its host, the game's included, and the game sends none, so the header is never doubled (owner decision of 2026-11-25) |
| Referrer-Policy, Permissions-Policy, X-Content-Type-Options, X-Frame-Options, COOP, CORP | done |
| Cross-Origin-Embedder-Policy | open (low): `require-corp` would block the website's embeddable call view |
| Cookies (§3) | done: `__Host-`/`__Secure-`, HttpOnly, Secure, SameSite=Lax; only the token's hash is stored |
| CORS | done: no `Access-Control-Allow-*` header for any origin |
| WebSocket Origin check | done at the `/play` namespace; an Engine.IO-level check is open; the per-address and per-session socket caps are done (`sockets.perAddress`, `sockets.perSession`) |
| Rate limits on unauthenticated routes (§13) | done: login, registration, guest, anonymous API (600/min per address), the website sign-in (30/min), and since 2026-11-04 health, the client's files and the website login hop (600/min per address and route) |
| Development routes | done: registered only with `SBR_DEV=1`, refused for a public address |
| Separate database roles (04 §1) | built (2026-11-04, audit-3 S1): the app connects as `sbr_app` (rows only; no UPDATE, DELETE or TRUNCATE on `match_events` or the migration record), migrations run as `sbr_owner` in the one-shot `migrate` service; neither may create roles; the app never receives the superuser's or the owner's password |
| Audit log (§16), TOTP 2FA (§2.1), cosign signing and verification (operator guide) | done |
| E-mail verification (§2.1) | done behind `SBR_FEATURE_EMAIL_VERIFICATION`, off by default (D59) |

## 19. Privacy (GDPR baseline)

Built; the full list of personal data is docs/PRIVACY-DATA.md.

- Data collected: e-mail (standalone only), display name, password hash, game history, the server's log lines with IP addresses (security only). No chat messages exist.
- Account deletion: self-service (`DELETE /api/v1/me`); personal data erased, match results kept under an anonymous placeholder name so others’ placements stay correct.
- Data export: self-service JSON download (`GET /api/v1/me/export`, `apps/server/src/http/routes/profiles.ts`).
- No third-party trackers, no ads, no external fonts or CDNs at runtime.

## 20. Not built

Planned in earlier drafts and not in the code: JWT embed and handoff tokens (§4), a session list with revoke (§3), a separate admin bundle and a four-eyes rule (§5.3), Trusted Types (§6), a master key and key rotation (§9), the `SafeHttpClient` (§10), same-device heuristics and the abuse score (§11, §13), the whole chat safety of §12, uploads (§14), WAL archiving (§15), logging of sign-ins, an IP per audit entry and an audit export (§16), passkeys and player 2FA (§2.1).
