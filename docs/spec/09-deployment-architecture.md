# 09 — Deployment Architecture

> Part of the Seasonal Bingo Royale specification. Index: [README](README.md).

## 1. Target: single VPS with Docker Compose (v1)

The installer offers two install types (decided 2026-10-23): **standalone** — own domain, own HTTPS through the game's own Caddy, base path `/`; or **integrated into the Seasonal Entertainment website** on the same server — no Caddy of its own and no published port, the app joins the website's Docker network and the website's Caddy forwards `/games/bingo/*` (HTTP and WebSocket) to it, `SBR_BASE_PATH=/games/bingo/`, `SBR_PUBLIC_URL=https://<website domain>/games/bingo/`, `SBR_TRUSTED_PROXIES` = every subnet (IPv4 and IPv6) of the website's Docker network, where that Caddy sits. Either type adds the operator's `--trusted-proxies` (proxies in front of the server, e.g. Cloudflare) to that list. Re-running the installer never switches the type without confirmation; `sbr status` shows it. A website install runs in `website` auth mode (D37: players sign in only through the website login, 07 §2.3); standalone installs keep the game's own accounts (`local`). **D38 (2026-11-02):** the game goes online on the owner's VPS only once the website login works end to end.

Reference host: 4 vCPU, 8 GB RAM, 100 GB SSD, Ubuntu 24.04 LTS (e.g. the owner’s Contabo VPS). Sized for ~200 concurrent players with large headroom; minimum 2 vCPU / 4 GB.

```
                Internet :443 / :80
                       │
              ┌────────▼────────┐
              │  caddy           │  TLS (ACME), HTTP/3, headers, rate/conn limits,
              │                  │  /            → web (static from app)
              │                  │  /admin       → admin (static from app)
              │                  │  /api, /ws    → app:3000
              └────────┬────────┘
       network: edge   │
              ┌────────▼────────┐        ┌───────────────┐
              │  app (server)    ├───────►  postgres 17   │  network: data (internal)
              │  :3000, :9464    │        │  volume pgdata │
              └────────┬────────┘        └───────────────┘
                       │ volume uploads
              ┌────────▼────────┐
              │  backup (cron)   │ pg_dump + uploads → age → /var/backups/sbr
              └─────────────────┘
```

- The app serves the built player and admin bundles itself (one image, no second web server), Caddy only proxies. Same principle the owner chose for the race project (simplest delivery).
- Postgres is on an internal-only network; no published port; its container has a read-only root, `no-new-privileges` and only the capabilities CHOWN, DAC_OVERRIDE, SETGID and SETUID (kit K89; `apps/server/test/containers.integration.test.ts`). Two roles (2026-11-04, audit-3 S1, [04](04-database-design.md) §1): the one-shot `migrate` service applies the migrations as `sbr_owner` and grants `sbr_app`, then the app starts as `sbr_app`. The installer makes both roles and their passwords (`SBR_DB_OWNER_PASSWORD`, `SBR_DB_APP_PASSWORD` in the env file, 0600, never printed; the kit's `ops/kit/lib/db-roles.sh` through psql's standard input; the owner may also create temporary tables). `sbr update` converts an install made before them once and keeps its env file for `sbr rollback`. A restore gives the restored schema back to the owner.
- **On the Seasonal Entertainment website** the game is not a separate site: the website’s reverse proxy forwards `/games/bingo/` (HTTP and WebSocket) to the bingo app, which runs with `SBR_BASE_PATH=/games/bingo` and without its own Caddy (the installer's website type, §3). Both apps can share one VPS; they keep separate databases and containers.
- The image (`Dockerfile`) holds the server bundle, its npm dependencies and the built player client (relative paths, so one build serves at `/` or under any base path); `/admin` redirects to the admin area inside the client (`./#/admin`). It runs as uid 10001 on a read-only root filesystem with `/tmp` in memory and one writable volume at `/data`. A production build registers no development route (quick sign-in, load accounts, Test a match, fast test rules, bot fill, system-abort route). The development code itself stays out of the shipped bundles: the server build replaces `src/dev/*` and the Test a match and dev sign-in routes with a stub (`apps/server/build.mjs`), and the client loads the Test a match and the dev sign-in menu only behind Vite's DEV flag; `apps/server/test/productionBundle.test.ts` builds both and fails on any development marker. Settings: `SBR_BASE_PATH` (`/` or `/games/bingo/`; routes, `/healthz`, `/readyz`, the client and the WebSocket `…/ws` all live under it), `SBR_PUBLIC_URL` (its origin may open the WebSocket unless `SBR_ALLOWED_ORIGINS` says otherwise), `SBR_TRUSTED_PROXIES` (the proxy whose `X-Forwarded-For` is believed), `DATABASE_URL`, `SBR_SEED_KEY`.
- `/metrics` is never reachable from outside: the app answers 404 to any request that came through a proxy (`X-Forwarded-For`), and the standalone Caddyfile and the website snippet answer 404 for the path themselves.
- Optional Compose profiles (planned, not in `ops/compose.yml` yet): `observability` (Prometheus, Grafana, Loki), `mail` (Mailpit for staging). Built: `standalone` (Caddy).

## 2. Files on the server

```
/opt/sbr/                     install root (owned by root)
  sbr, lib/                   CLI and its shell library (/usr/local/bin/sbr links here)
  compose.yml                 the stack (app, postgres; caddy for standalone)
  compose.website.yml         website installs, own-Caddy mode: the app on the website's network
  compose.website-nginx.yml   website installs, nginx mode: one loopback port, fixed app subnet
  caddy/Caddyfile             standalone (the folder is mounted, so `caddy reload` sees changes)
  routes/bingo.caddy          website installs, own-Caddy mode: the game's route (D37)
/etc/seasonal/routes/bingo.conf  website installs, nginx mode: the game's route (D37)
  src/                        git checkout: the stack files, and the source an image is built from
/etc/sbr/install.conf         install type, environment, address, repository and ref
/etc/sbr/prod.env             secrets + public URL (0600)
/etc/sbr/staging.env
/var/lib/docker/volumes/…     pgdata, uploads (per env)
/var/backups/sbr/<env>/       encrypted backups
```

## 3. One-command install

```
git clone https://github.com/weudlll-cyber/seasonal-bingo-royale.git sbr
less sbr/ops/install.sh    # operator reviews it
sudo bash sbr/ops/install.sh [--type standalone|website]
```

Every answer is also a flag (`--env`, `--address`, `--email`, `--age-key`, `--smtp-host/-port/-user/-from`, `--smtp-password-file <file|->` — a password never goes on the command line —, `--repo`, `--ref`, `--trusted-proxies <range,…>|none` — extra trusted proxies, kept on re-runs, `none` removes them —, `--yes` for unattended runs, `--dry-run` to show every step without changing anything, not even a git fetch); `docs/operator-guide.md` walks through both types. A re-run keeps the earlier answers (read back from `/etc/sbr/<env>.env`, also with `--yes`) and every key of that file the installer does not write itself (the operator's own settings); an empty SMTP answer keeps the saved value. An IPv6 address is written in brackets in URLs (`https://[2001:db8::1]/`), bare as Caddy's site address. Values in the env file are single-quoted, so Compose takes them literally. The default ref is `master` (the installer works from `master` once the audit branch is merged).

The script (idempotent, re-runnable):
1. Asks the install type first (standalone or website). Checks OS, CPU/RAM/disk; standalone: ports 80/443 free; website: detects the website's mode the way the website's own installer does — **own Caddy** (the Caddy container of the compose project `seasonal-site` holds 80/443) or **nginx** (host nginx serves 80/443) — or stops with a plain message that the website must be installed first.
2. Installs Docker Engine + Compose plugin from Docker’s official repository if missing.
3. **Asks** for the environment name (`prod`/`staging`), the public address (standalone: domain or IP; website: taken from the website's `SITE_DOMAIN`), the admin e-mail, optional SMTP settings, and the operator’s `age` public key for backups.
4. Generates secrets with `openssl rand`, writes `/etc/sbr/<env>.env` (atomically: written beside it and renamed).
5. Gets the app image of a git ref (`--repo`, `--ref`; default: the last install's, else `master`; a changed `--repo` replaces the checkout's origin; the fetch prunes branches deleted upstream; the source is always checked out, for the stack files). A version tag takes the **signed release image** (kit K109, `ops/lib/release.sh`): `sk_cosign_install` installs the kit's pinned cosign (checksum checked), `sk_image_verify` checks the keyless signature of the release workflow run in this repository from the tag's commit (`SK_IMAGE_COMMIT`), and the image is pulled by digest and named `sbr-app:<commit>`. Anything else is built on the server. `--image-source release|build` (kept as `SBR_IMAGE_SOURCE` in `install.conf`) decides instead; until a first release exists every install builds.
6. Starts the stack and waits for `/readyz`; there is no separate migrate step: the app applies pending migrations on start (checksummed, `apps/server/src/db/migrator.ts`) and does not answer ready before.
7. The first admin is created with `sbr admin create-super` (password asked inside the app container, never echoed or logged; roles `super_admin` and `organizer`). The one-time **bootstrap token** and the page `https://<host>/admin/setup?token=…` where the first `super_admin` sets password and 2FA wait for the admin app (WP-19).
8. Installs the backup timer (systemd); log rotation is the Compose file's (Docker `local` driver, 5 × 20 MB per service, spec 08 §6); prints the next steps (website: a short summary of the applied route and the checks through the website's proxy; how to pull backups). A standalone install first sets up the server's security with the kit's host baseline (§8, K88).

**Website installs (D37).** The app runs with `SBR_AUTH_MODE=website` and the installer writes the game's own route file for the website's mode (mode 0600: it holds the proxy secret), never editing the website's files. It generates the proxy secret `SBR_WEBSITE_PROXY_SECRET` once (kept in `/etc/sbr/<env>.env` like the other secrets, never printed); the route file sends it to the app in `X-Sbr-Proxy-Secret` on the sign-in route only, after the authorize call (07 §2.3):

**Automatic since INSTALL-AUTO (2026-11-05).** The installer reads what the website's own installer recorded in `/etc/seasonal/install.conf` (no secrets; flags still win; without the file the detection and questions as before): `MODE` must agree with the detection (else it stops), `SITE_DOMAIN` is the website's domain (no question), `INSTALL_DIR` is the website's checkout (own-Caddy mode), and `BINGO` other than `yes` stops before anything is changed (run the website installer again with `--bingo`). It puts the route file in place and applies it with a rollback (`ops/lib/websiteApply.sh`): nginx — `nginx -t`, on failure the previous file back (or the new one removed) and `nginx -t` green again, else `systemctl reload nginx`; own Caddy — into `<checkout>/deploy/site/routes/bingo.caddy` after checking that the running Caddy has `/etc/caddy/routes` mounted (else: run the website installer with `--update`), `caddy validate` inside the container, rollback or `caddy reload`. No other website file is touched. At the end it checks through the real proxy (`curl --resolve`): `/games/bingo/` answers 200, the sign-in route without a cookie ends at the website's `/login?next=…`, the authorize endpoint answers 204 with `X-Acting-Guest` (401 from an older website accepted), the account-changes feed answers the app; each failure is named. Re-runs and `sbr update` apply the same way; `sbr uninstall` removes only the game's route file and reloads. The manual steps remain as a fallback in the operator guide ("Website by hand").

- **nginx mode:** `<routes dir>/bingo.conf` (default `/etc/seasonal/routes/`, `--website-routes-dir`): `location /games/bingo/` (HTTP and WebSocket upgrade) proxying to the app on `127.0.0.1:<port>` (the app publishes that one port on loopback only), `location = /games/bingo/auth/website` with `auth_request` to the website's authorize endpoint (default `/api/games/bingo/authorize`, `--website-authorize-path`) and the four `X-Acting-User*` headers copied from its answer (`auth_request_set`), client-sent `X-Acting-User*` and `X-Sbr-Proxy-Secret` headers cleared on both locations, a refused authorize answer redirected to the app's `/games/bingo/auth/website/login` with the same query (the app sends on to the website's login, default `/login?next=`, `--website-login-path`, with the sign-in route and the wanted page as return path, D43), and `/games/bingo/metrics` answered 404. It prints the one include line the website's server block must have: `include /etc/seasonal/routes/*.conf;`. `SBR_TRUSTED_PROXIES` is the subnet of the app's own compose network (where the published port's connections come from).
- **own-Caddy mode:** `<sbr root>/routes/bingo.caddy` with the same routes, `forward_auth` (with `copy_headers`) on the sign-in route, `request_header -X-Acting-User*` and `-X-Sbr-Proxy-Secret` on every route and the secret added after `forward_auth`; it prints how to copy the file privately (`install -m 0600`) and mount the routes folder into the website's Caddy and the one `import` line its site block must have (as before). `SBR_TRUSTED_PROXIES` is every subnet of the website's network.
- `sbr status` shows the auth mode and whether the website's authorize endpoint answers (any HTTP answer counts as reachable; 401 without a browser session is the expected one).

With an IP address instead of a domain, Caddy uses its internal CA (`default_sni` set to the IP, since clients send no SNI to an IP) and the script warns that browsers will show a warning until a domain is set.

## 4. Operations CLI (`sbr`)

| Command | Does |
|---|---|
| `sbr status` | Containers, version, health, last backup (and a failed scheduled one, §6) |
| `sbr update <version>` | Planned with release images: verify signature, take a backup, pull, migrate, rolling restart (app down < 10 s; running realtime matches resume from the event log). Built today: `sbr update <git ref>` refuses while the last update is unconfirmed (`sbr confirm` or `sbr rollback` first, so its rollback data is never overwritten), builds the image from the ref on the server, then takes a backup and a plain pre-update dump (as fresh as possible before the switch), installs the ref's stack files (compose files, Caddyfile, `sbr` and its library; the previous ones are kept for `sbr rollback`, which puts them back), restarts (the app migrates on start) and prunes images nothing uses (before 2026-11-04 only the image changed: an install from before then gets the new stack files by running the installer again; rolling back an update to a ref from before then leaves that ref's stack files, the installer run again puts the current ones back) |
| `sbr confirm` | The update works: deletes the plain pre-update dump and the rollback data; app images no environment uses or can roll back to are pruned |
| `sbr rollback` | Asks (`--yes` skips it), takes a backup of the current state; if migrations changed the schema, stops the app and restores the pre-update dump with the schema dropped, in one single transaction that stops at the first error, so the live data goes only when the whole restore succeeded (dump kept unencrypted, root only, in `/var/lib/sbr/<env>/`, written whole or not at all, deleted by `sbr confirm` or the rollback); then sets the previous image, stack files and ref back. Any failure after the app was stopped starts it again unchanged. Data written since the update is then lost, except in the backup taken first |
| `sbr backup` / `sbr restore <file>` | The kit's backup script (K61). A restore needs the operator's age key file (`--identity <file>`), which never stays on the server; before anything is stopped it refuses another environment's backup and a seed or recovery key that differs from the server's unless `--force-env` (the backup's keys then replace them); asks; stops the app; restores the database in one transaction and the uploads (the live maintenance flag stays); writes the keys, gives the schema to the owner role and starts the stack. A restore that fails after the stop leaves the app stopped. `sbr restore --drill <file>` is the kit's drill; `sbr drill <file>` runs it and Bingo's (below); `sbr rewrite_backup <file>` writes a backup made before the kit's format again in it |
| `sbr logs [service]` | Follow logs |
| `sbr admin create-super` | Break-glass super admin; the audit entry follows with the `audit_log` table (WP-19), not written yet |
| `sbr maintenance on ["reason"]|off` | A flag file in the app's data volume (`/data/maintenance`), read at most every 2 s; its text (at most 200 characters) is the reason. Creating and starting matches answer 503 `MAINTENANCE` with the reason; nothing starts by itself (no automatic start at a set time, no start when full: the match waits in its lobby and starts within 5 s of `sbr maintenance off`, D22); running ones play to the end. `GET /api/v1/maintenance` answers `{ on, reason }`; the client asks on load and every 30 s, shows "Maintenance — we'll be back shortly" with the reason instead of the lobby and the create form, and a banner above the host console. Match screens stay as they are, and sign-in stays reachable so admins can sign in (decided 2026-10-26). |
| `sbr route` | Website installs only (2026-12-08): writes the game's route file again with the installed version's scripts (nginx `bingo.conf` or the own-Caddy copy), runs the proxy's own check (the earlier file comes back on a refusal), reloads it, prints the identity header names it passes (never the secret), then runs the checks through the website. Run it after `sbr update` when a version changes the route: the update runs inside the command that started it, so its own route step is the previous version's (v1.2.0 to v1.3.0: the ten identity headers of kit K154) |
| `sbr loadcheck [--players 200] [--spectators 50] [--minutes 10] [--cpuset CPUS]` | The load check of 12 §5 on the install itself (2026-11-04).<br>**Refuses** with the reason while real players are in a match that is not over, or while maintenance is off and anyone is signed in.<br>**Accounts:** the CLI inside the app container (`dist/cli.js loadcheck`, never an HTTP route) makes a host and the players and spectators. They have the role `load_check` (migration 0014), no e-mail and no password, and one session each; their cookies stay in a root-only work folder.<br>**Run:** the generator (`dist/loadcheck.js` of the same image, no development code, no `SBR_BUILD_DEV`) runs in a short-lived container on the internal network against the app's own port, with stdin carrying the cookies. It plays one realtime royale with the published defaults (draws every 4 s, taps inside the speed window, spectators watching) for at most the given minutes, then the host aborts it.<br>**Output:** when a draw arrives (players and spectators) and when the screen shows it, p50/p95/p99; tap acknowledgement and where a tap's time goes on the server; what the live updates cost per draw (state fetches, building time, bytes); gaps between draws; errors; and the app's and PostgreSQL's CPU and memory peaks (docker stats).<br>**Pinning:** `--cpuset` puts the generator on those CPUs instead of capping it at 2.<br>**Cleanup:** the CLI aborts what is still open, removes every load account and session, and verifies that nothing is left, also after a failed run (exit trap).<br>The game's limits stay. Its host alone may create and start its match while maintenance is on (permission `match.loadcheck`). |
| `sbr uninstall [--purge-backups]` | Removes one environment and nothing else, after the operator types its name: its Compose project with its volumes, its backup timer, the game's own route file (nginx: `bingo.conf`, then `nginx -t` and a reload; own Caddy: its copy in the website's checkout; then `nginx -t` / `caddy validate` and a reload), its settings and state; with the last environment also the `sbr-app` images, the unit files, `/opt/sbr` and the `sbr` command. Backups stay unless `--purge-backups`; Docker, the `sbr-backup` group and the PostgreSQL image stay. Never another Compose project, the website or its files (move rehearsal, 2026-11-04). |

## 5. Bootstrap and first start

- Fresh database → migrations → seed (roles, permissions, patterns, default rulesets, settings v1, lobby room, first leaderboard period).
- `/admin/setup` is active only while no `super_admin` exists **and** a valid bootstrap token is presented (with the admin app, WP-19; until then `sbr admin create-super`).

## 6. Backups (operational detail of [03-security-architecture.md](03-security-architecture.md) §15)

- systemd timer `sbr-backup@<env>.timer` at 03:30 local runs `sbr --env <env> backup`, the kit's script (K61): `pg_dump -Fc`, a tar of the uploads volume without the maintenance flag and the feed status (read by a helper container; live state, not data), the env file's `SBR_SEED_KEY` and `SBR_RECOVERY_KEY` as secret files and a manifest, in one tar → `age -r <operator key>` → `/var/backups/sbr/<env>/sbr-<env>-<timestamp>.tar.age`, written as `.partial` and renamed when complete; the plain parts live in a work folder removed on exit, also after an error, and any failing step fails the run. A failed run starts `sbr-backup-failed@<env>.service` (`OnFailure=`), which logs an error to the system log; `sbr status` shows the failed unit until the next run succeeds. Retention: the 14 newest, plus the newest of each of the 8 weeks before them. Folders 0750 and files 0640, group `sbr-backup`.
- Pull to the operator’s own computer: the kit's `ops/kit/pull-backups.sh` (Linux and macOS, rsync over SSH: each file under a temporary name, renamed when complete) or `ops/kit/pull-backups.ps1` (Windows, scp over the built-in OpenSSH: each file to `<name>.part`, size-checked against the server, then renamed; the newest 30 stay on the PC, a log and an exit code per run; the PC backup standard, kit K133), run by the operator on their machine as a user in the group `sbr-backup` (no root login); only files not there yet are copied; no backup yet is a plain message. The operator holds the only private key.
- Optional WAL archiving profile for 15-minute RPO (planned).
- Monthly restore drill: `sbr drill <file>`: the kit's drill (a temporary container, every table's rows against the dump), then Bingo's, which restores into a temporary container (removed on exit; readiness wait capped at 60 s), counts migrations, accounts, matches and events, and runs the app image's `node dist/cli.js check-seed-key` against it with the backup's seed key (passed in the environment, not on a command line): it opens the newest sealed seed (a `lobbyOpened` event in encoding version 2 or 3) and the drill fails when the key does not open it, or when the backup holds no key. With no match stored yet there is nothing to open, which the drill reports.

## 7. Staging on the same VPS (planned)

- Planned: separate Compose project, separate volumes and env file, separate subdomain, Caddy basic-auth; resource limits keep staging from starving production (staging app 0.5 CPU / 512 MiB).
- **Today: one environment per server.** Compose project, volumes, env file and backup timer are already per environment, but a standalone staging would need ports 80/443 held by prod's Caddy, a website staging the same `/games/bingo` route and snippet, and the install record holds one environment. The installer refuses a second environment on a server; staging runs on its own VPS.

## 8. Self-hosted and cloud variants

| Variant | Notes |
|---|---|
| Any Linux server with Docker | Same install script. |
| Behind an existing reverse proxy (nginx, Traefik) | The website install type is this case for the Seasonal Entertainment website; for any other proxy the operator proxies `/` and `/ws` with WebSocket upgrade and sets `SBR_TRUSTED_PROXIES` (and `SBR_BASE_PATH` under a path). Example configs in `ops/examples/` (nginx, an existing Caddy). |
| Managed Postgres (cloud) | Planned: set `DATABASE_URL` and disable the `postgres` service with an `external-db` profile (not in `ops/compose.yml` yet). |
| Kubernetes (future) | `ops/k8s/` Helm chart planned at scale step 2: Deployment (app, HPA on CPU), Job (migrate), Ingress with WebSocket support, Secret from external secret store, Redis, managed Postgres, S3-compatible bucket for uploads. The image and env contract are already identical, so no app change is needed beyond the Redis adapters. |

## 9. Hardening checklist for the operator (in `docs/operator-guide.md`)

- SSH keys only, root login off (`PermitRootLogin no`; the operator works with `sudo` and pulls backups as a user in the group `sbr-backup`): by hand, the installer only reports what SSH allows. `unattended-upgrades` on, `ufw` allowing SSH's ports, 80 and 443, fail2ban for SSH: set up by the installer on a standalone server (the kit's host baseline); a website install leaves the host to the website's installer.
- Docker daemon: `live-restore`, `userns-remap` optional, log rotation.
- Domain: CAA record for the ACME CA, DNSSEC if the registrar supports it.
- A CDN or Cloudflare proxy in front is not supported for now (owner decision 2026-11-04, audit-3 S3; 03 §13 layer 3): every visitor would share the CDN's rate limits. Point DNS straight at the server (with Cloudflare: “DNS only”).
