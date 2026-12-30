# 07 — Integration Architecture

> Part of the Seasonal Bingo Royale specification. Index: [README](README.md).
>
> Status of 2026-12-30: built are the local and the website sign-in (§2.3, §2.4), the chat frame and the call dock (§6, §6a), the way back (§6b) and the open-rounds list (§7). Embedding, the JWT handoff, OIDC, webhooks and the public read API are not built (§8).

## 1. Goals

- **Standalone:** own accounts, own login, own database. Works with zero external services.
- **Integrated:** users of an existing website (first target: the Seasonal Entertainment website) play without a second account, and the game can be placed on that website’s pages with minimal effort.
- An installation runs in one of two modes (§2): local accounts, or the website's login. Both at once, and several identity providers, are not built.

## 2. Identity adapters (port `IdentityProvider`)

| Adapter | Protocol | When to use |
|---|---|---|
| `local` | Own e-mail/password + TOTP | Standalone |
| `proxy-header` | The host's reverse proxy asks the host site who the visitor is (nginx `auth_request` / Caddy `forward_auth`) and passes the answer as request headers to one game route (§2.3) | Game served under the host's own domain behind the host's proxy — **the Seasonal Entertainment website (D37)** |

Built: `local` (standalone) and `proxy-header` (website installs, D37). OpenID Connect and a JWT handoff for other host sites are not built (§8). An installation runs in one of two modes (`SBR_AUTH_MODE`): `local` (default) or `website`; in `website` mode the game's own registration, password sign-in and development sign-in are off (§2.3).

### 2.1 Account linking rules

Built for the website's sign-in:

- External identities link by `(issuer, subject)` only (`external_identities`, 04 §3.1).
- The first sign-in through the website creates a local account **without** password; no e-mail is stored.
- No silent linking by e-mail: it would allow an account takeover through a provider that does not verify e-mails.
- Display name: the website's; on collision a numeric suffix is added.
- Roles are recomputed at every sign-in (`source=idp_mapping`; losing the right removes the role); `super_admin` can **never** be granted by mapping, it stays with `sbr admin create-super` and server commands (D41, 2026-11-03). `security_admin` no longer exists (migration 0029).

Not built: an explicit flow to link an external identity to a logged-in local account, and a configurable `role_mapping` from claims.

### 2.2 JWT handoff contract

Not built (§8). The section number stays so the references to §2.3 and §2.4 hold.

### 2.3 Proxy header contract (D37)

The pattern of the website's event-bot admin page (`/bot-admin/`, website repository `server/src/bots/adminAuthorizeRoutes.js` and `docs/AUTH.md`): the game never sees a password or a website session; the website's proxy asks the website and forwards only the answer.

```
browser ──GET /games/bingo/auth/website?next=…──► website proxy (nginx / Caddy)
                                                    │ auth_request / forward_auth:
                                                    │ GET <authorize endpoint> with the browser's Cookie
                                                    ▼
                                                  website ── 2xx + X-Acting-User-* headers (or 401/403)
                                                    │
         proxy clears any client-sent X-Acting-User-* and X-Sbr-Proxy-Secret,
         copies the answer's headers, adds X-Sbr-Proxy-Secret ──► game app
         (refused: 302 to <base>/auth/website/login?next=… ──► game app ──► website login)
```

- **One route reads identity headers:** `GET <base>/auth/website` (inside the website: `/games/bingo/auth/website`). The proxy protects exactly this route; every other path of the game is proxied without asking the website and without those headers.
- **Headers** (names configurable, defaults matching the website's answer of 2026-11-04): for a member in good standing `X-Acting-User-Id` (the website's user id, never reused; an opaque string to the game), `X-Acting-User` (username), `X-Acting-User-Roles` (comma-separated: `member`, `organiser`, `admin`), `X-Acting-User-Email-Verified` (`true` for every account in good standing), `X-Acting-User-Can-Host` (`true`/`false`: the website's permission to host this game; per game on the website since 2026-11-09, admins always) and `X-Acting-User-Steps` (the member's Discord steps: base64url of compact JSON, at most three `{ ladder: holder|farmer|investor, name, icon }`, each the highest step, the icon a site-relative path or null; `[]` without Discord or steps). Anyone else (signed out, locked, required 2FA not set up) gets `204` with only `X-Acting-Guest: true`; an older website answered 401/403. The authorize call carries the browser's `Cookie`, `Origin`, `Host` and `X-Original-Method`. The steps header is checked strictly (`@sbr/contracts` `parseSteps`: at most 2 KB, at most three entries, a known ladder, a name of at most 40 characters, an icon with one leading "/" or null); anything else counts as no steps, is logged once, and the sign-in goes on. The steps are kept per account as last seen at sign-in and shown next to the name in the waiting room, on the leaderboard and on the profile, and the signed-in member's in the header (a match's standings and result rows show none, owner decision of 2026-11-26), the icon loaded from the website's own origin.
- **Player figure (D69, 2026-12-08):** `X-Acting-User-Figure` carries the member's player figure as the kit's code (kit v0.57.0, K153): the chosen figure, else the member's fixed random one, `randomFigure(String(website user id))`; always sent for members, never for guests (website `docs/GAME-INTEGRATION.md`, master 6d2d2d1). The kit's `identityFrom` reads it and keeps it only when `parseFigure` accepts it. The code is kept with the game session (`sessions.figure`) and copied into the match entry on joining (`match_entries.figure`, migration 0028); a changed figure shows from the member's next sign-in (the account-changes feed has no kind for it). Without a valid code the server draws the kit's random figure of the website user id (the account's subject, which the kit accepts only as a canonical decimal id, so it is the website's own seed); standalone the account id, a bot its name. Only the code reaches the browser, with the player list (`PlayerSummary.figure`) and the league and profile rows; the seed never. A deleted account's code is removed. The route file copies and clears the header like the other identity headers (`SBR_WEBSITE_HEADER_FIGURE`).
- **The ten identity headers in the route (kit v0.57.1, K154, 2026-12-08):** the route file copies from the authorize answer on the sign-in route, and clears from the browser's request on every path, every header the kit's `identityFrom` reads: `X-Acting-User-Id`, `X-Acting-User`, `X-Acting-User-Roles`, `X-Acting-User-Email-Verified`, `X-Acting-User-Can-Host`, `X-Acting-User-Can-Test`, `X-Acting-User-Steps`, `X-Acting-User-Figure`, `X-Acting-Guest` and `X-Game-Testers-Only`. The installer's list (`ops/lib/websiteApply.sh` `header_names`) is the eight names the env file may rename, then every one of the kit's ten not named yet (the two of test rounds keep the kit's names in the app too); the kit refuses a list that leaves one out and writes no file. Up to v1.2.0 the route lacked `X-Acting-User-Can-Test` and `X-Game-Testers-Only` (and v1.2.0 the figure), so a browser could send a forged "May test" or "not Coming soon" to the sign-in beside the real secret. `apps/server/test/websiteRoute.integration.test.ts` forges all ten in nginx and Caddy from a list of its own; `apps/server/test/websiteForgedTester.integration.test.ts` shows the server gives no tester rights for the header without the proxy's secret. A server gets the new file with `sbr route` after `sbr update` (09 §4).
- **Trust:** the game accepts them only on that route, only in `website` mode, only from a peer address in `SBR_TRUSTED_PROXIES`, and only when the request carries the proxy secret in `X-Sbr-Proxy-Secret` (`SBR_WEBSITE_PROXY_SECRET`, generated by the installer, kept in `/etc/sbr/<env>.env` and the game's route file, both 0600; compared in constant time). Anywhere else they are ignored (no other code reads them); a local process on a trusted address without the secret signs nobody in (403). The proxy route file clears client-sent identity headers (the ten above) and `X-Sbr-Proxy-Secret` before it adds the website's answer, and sets the secret only after the authorize call, so the website never sees it.
- **The website's session cookie** (`__Host-se.sid`; `se.sid` without Secure) goes only to the authorize request; the route file removes it from every request it passes to the game (HTTP and the WebSocket upgrade; nginx rewrites `Cookie`, Caddy replaces it after `forward_auth`), so the game never holds a website session (website planning, 2026-11-09; `apps/server/test/websiteRoute.integration.test.ts` runs both route files in nginx and Caddy).
- **Account:** found or created by `(issuer, subject)` = (the site origin, `X-Acting-User-Id`) per §2.1: no password, no e-mail stored. The display name follows the website at each sign-in (a numeric suffix on collision, §2.1). Roles are mapped and recomputed at every sign-in (`source=idp_mapping`): `X-Acting-User-Can-Host: true` → `organizer` (may host; D46, 2026-11-04, replaces D40: the website role no longer decides hosting, and `organiser` alone grants nothing); `admin` → `game_admin` (a game admin, who may host too; D41); every account keeps `player`; `super_admin` is never granted by mapping (§2.1). `X-Acting-User-Email-Verified: true` sets the account's e-mail as verified for league points (03 §11), `false` clears it. A website id the website deleted (§2.4) is refused.
- **Guests (D47, 2026-11-04):** on the sign-in route a guest answer (`X-Acting-Guest: true`) or no valid identity goes on to `<base>/auth/website/login` with the same `next`, the browser's game session untouched. A visitor without a game session watches: the client takes a watch-only guest session (the guest role: `match.watch`), so the lobby, running matches (spectator view, D24), results, Verify, the leaderboard and profiles are readable; Join and the account page send a visitor without an account to `<base>/auth/website/login?next=<this page>`. Every write without an account is refused on the server (401, or 403 from the CSRF check or a missing right), whatever the client shows.
- **Session:** the route starts the game's own session (03 §3, rotated) and redirects to `next` (D43): a same-origin path under the base path in printable ASCII, without a scheme, host, `//` or backslash; anything else goes to the base path (the lobby). The client's sign-in button goes to this route with the page it shows as `next`. The website's login sits in front: when the authorize endpoint refuses (not signed in), the proxy redirects to `<base>/auth/website/login` with the same query; the game answers 302 to `SBR_WEBSITE_LOGIN_PATH` (default `/login?next=`) followed by the URL-encoded `<base>/auth/website?next=<URL-encoded page>`, so after signing in the visitor comes back through the route to the page they wanted (D43, 2026-11-03).
- **Deleting the account:** a website account has no password; it is deleted by typing its display name to confirm (`DELETE /me { displayName }`, D42). Everything else of account deletion is unchanged (03 §19).
- **Session end (D49):** a member's game session from the website sign-in and a guest's game session last at most 7 days (absolute; idle 7 days; the same session lengths in every game of the website, owner 2026-11-09; admin sessions 8 hours / 30 minutes; standalone unchanged: 30 days / 7 days idle). A change on the website (deleted, locked, unlocked, rights) ends all the player's game sessions within one poll of the account-changes feed (§2.4); the next action signs in through the website again. A suspended game account is refused by the route (403).

### 2.4 Account-changes feed (website mode, D49)

The website lists account changes at `GET http://site:3800/api/games/bingo/account-changes?since=<cursor>` with the header `X-Games-Sync-Token` (64 hex characters; the installer copies `/etc/seasonal/games-sync-token` into the game's root-only env file at install and `sbr update`; never printed, logged, shown in `sbr status` or put into backups). Answer: `{"changes":[{"id":42,"kind":"locked"}],"next":"118"}`; `id` a number, compared as `String(id)` with the stored website id; kinds `deleted`, `locked`, `unlocked`, `rights` (also sent for a password change or reset on the website, which so ends the member's game sessions; owner, 2026-11-09); at most 500 per answer; `since` digits only, absent or `0` from the beginning; `next` unchanged while nothing is new; 401 wrong token, 400 bad cursor, 404 switched off.

- **Reaching it:** the app joins the website's Docker network in both modes (own Caddy: the network of its Caddy; nginx: of its `site` container) and calls `http://site:3800`. In nginx mode that network is not trusted for the sign-in route (only the edge subnet is).
- **Polling** (`apps/server/src/website/accountFeed.ts`): every 2 minutes, following `next` until a page brings no changes (at most 20 pages a poll); the cursor is kept as a string in `sbr.website_feed`. Unknown kinds are logged once and treated like `rights`; ids not linked to a game account are skipped. A failing feed (network, 401, 404) is retried at the next poll and shown in `sbr status`; play goes on. Without the token file the feed stays idle, with a warning.
- **Each change** (`apps/server/src/website/accountChanges.ts`): every kind revokes all the account's sessions at once and closes its sockets (the existing revoke and the gateway's per-session disconnect); a player in a running match keeps card and results and returns after signing in again; a locked account gets the guest answer and stays a guest. `deleted` also deletes the game account through the existing path (03 §19): it becomes "deleted player" plus its fixed four-character tag (D51) in past rounds and match histories, its points stay there, it leaves the leaderboard, its name and steps are gone, the event log is never rewritten; its website id is kept in `sbr.website_deleted`, so a later sign-in with it is refused. What the game keeps per player: [docs/PRIVACY-DATA.md](../PRIVACY-DATA.md).
- **Standalone installs** keep `local` mode unchanged: the route answers 404, registration and password sign-in work as before.

## 3. Embedding

Built only as far as D37 needs it: the game runs on the website's own domain under `/games/bingo` (same site), so the session cookie is first-party and no iframe of the game is needed. The embed loader, the three embed modes, the postMessage protocol and the embed allowlist (`embed_origins`, decision D4, 2026-10-19) are not built (§8).

## 4. Seasonal Entertainment integration (first target)

Facts from the website concept (owner, Oct 2026): one login for website and games; separate member and organizer areas; certain website users may start games; Telegram and Discord are linked on the website for roles and identity.

Mapping into this game:

| Website concept | Game |
|---|---|
| Website login | `proxy-header` (D37, §2.3): the website's proxy answers who the visitor is; players sign in only through the website login |
| Members | role `player` |
| Organisers | role `organizer` (may host), mapped at every sign-in |
| Website admins | `admin` → `game_admin` (D41, §2.3); `super_admin` is assigned inside the game |
| Telegram/Discord linkage | stays on the website; the game receives only the resulting identity and roles |
| Website pages | the game at `https://<site domain>/games/bingo`; the games page links to it |

**D37 (2026-11-02, replaces D3):** the website has its own server-side sessions and no OpenID Connect provider (checked 2026-10-19), and its proxy already authorizes the event bot's admin page with `auth_request`. The game uses the same delivery:

- The game is served at `/games/bingo` on the website's domain (the website's rule for games, 2026-10-17). Its own cookie is scoped to `Path=/games/bingo` and does not collide with the website's `__Host-se.sid`.
- The website provides an authorize endpoint (default path `/api/games/bingo/authorize`, configurable in the game's installer) that answers a signed-in, unlocked user with 2xx and the identity headers of §2.3, anyone else with 204 and `X-Acting-Guest` (401/403 from an older website); the game's installer writes the proxy route that calls it for `/games/bingo/auth/website` only.
- The proxy route file is the game's own (nginx: a location file the website includes with one line; the website's own-Caddy mode: `routes/bingo.caddy` with `forward_auth`), never an edit of the website's files (09 §3).
- **D38 (2026-11-02):** the game goes online on the owner's VPS only once this works end to end.

## 5. Notifications into the host

Not built: outbound webhooks (`match.scheduled`, `match.started`, `match.finished`, `season.complete`) were planned; the website reads the game through the open-rounds list (§7) and the account-changes feed (§2.4).

## 6. Chat in integrated mode

The game has no chat of its own (D55, 2026-11-06). On the Seasonal Entertainment website the website's chat room is the only chat (decision D5, [README](README.md) §4); a standalone install has no chat.

- Room slug `bingo` in the website chat, embedded through the website's `/embed/chat?room=bingo&theme=<light|dark>` in a frame on pages under `/games/bingo/` (same site, so the website login applies; see the website's `docs/EMBED.md`, "The embedded games' rooms"). The website creates the room at its start while Bingo is switched on (SE-EMBEDDED-GAMES, website merge 82e9e30): everyone reads, members write.
- In website mode the session answer (`GET <base>api/v1/session`) carries `chat: { path, room }` from `SBR_CHAT_PATH` (default `/embed/chat`) and `SBR_CHAT_ROOM` (default `bingo`); the client builds the frame's address from its own origin (the site's), so no website address is written into the game. On the lobby, a match screen (player, out player, spectator) and the host console the chat is **docked under the game** (the kit's `DockedScreen`, K18, 2026-11-24; `apps/web/src/shell/DockedChat.tsx`): a strip as wide as the page and 190 px high (150 px in a window under 760 px high), always in sight, on a desktop (landscape, 900 px wide or more); on a phone the kit's bar at the bottom, which opens the chat as a sheet over the game and closes it again (Close, Escape). There is no button in the top bar and nothing is remembered: the dock stays mounted from the lobby to the match to the console, so the chat keeps its room and what was typed. The frame's first address carries the game's `theme` (`light` or `dark`); a switch reaches the frame as a `theme` message (the kit, v0.68.0), so the frame is not loaded again and keeps what it holds. A standalone install has no dock, no frame and no request for the embed page. (Before K18: a "Chat" button and a side panel or drawer, open state in `sbr.chat.open`.) The game's CSP keeps `frame-ancestors 'self'` and says `frame-src 'self'`.
- Game announcements (Season Complete, cuts, winner) stay in the game's own announcement strip, not posted into the website chat.

## 6a. Live call

The one call the website shares with its games (kit K77, owner decision of 2026-11-27) is docked beside the chat in website mode: the dock's slot frames the website's own view (`/embed/call/shared`) and shows it only while a call is live; after a round's result a link leads back to it (`/calls/<id>`). Standalone frames nothing. A call linked to one match is separate and not built.

A call linked to one match (01 §12a, a stored `hostCallRef`) is not built: there is no such column and no form field (04 §7).

## 6b. A way back to the website (website mode)

Required for every embedded game by the website (its `docs/GAME-INTEGRATION.md` section 8, decided 2026-11-17). In website mode (`authMode: 'website'` in the session answer) every screen shows a small link **"← Seasonal Entertainment"** at the top left of the top bar, before the brand; it leads to the website's games page, the root-relative `/games`, as an ordinary link in the same tab (no `target`, no popup). It is small muted text in the game's own colours (light and dark), so it takes no play area; on a phone it has its own short first row of the bar, still at the top left. A standalone install does not render it. Since kit v0.11 it is the kit's `BackLink` inside its `AppHeader` (`apps/web/src/shell/Header.tsx`; Bingo's order in the bar `apps/web/src/shell/header.css`), a 44 px target (the kit's DECISIONS K29) named "Seasonal Entertainment" (the arrow is drawn, not read). Every route renders inside the shell, so it is on every screen.

## 7. Open rounds for the website

`GET <base>api/public/open-rounds` (standalone `https://<bingo domain>/api/public/open-rounds`, embedded `https://<site domain>/games/bingo/api/public/open-rounds`) answers the contract shared with the website, word for word in [docs/OPEN-ROUNDS.md](../OPEN-ROUNDS.md): no login, `Cache-Control: public, max-age=30`, at most 60 requests a minute per address, at most 20 rounds whose sign-up is open now (in the lobby, no start countdown running, an asynchronous lobby window not closed) and whose host ticked "Show on the Seasonal Entertainment website" (create form, or the host console's lobby until the countdown; website mode only, off by default). Test matches (the fast test profile) and matches with bots are never listed; no player names. `joinUrl` is the match's lobby page on the endpoint's own origin (`<public address>#/match/<code>`). In a standalone install the option does not exist, so the list is empty. The website's proxy lets the path through like every other game path (it asks the website only on the sign-in route).

## 8. Not built

Planned in earlier drafts and not in the code: the adapters `oidc`, `jwt-handoff` and `oauth2-userinfo` and the identity provider settings; the JWT handoff contract (`POST /auth/handoff`, a host-signed EdDSA token with a `jti` replay cache); the embed loader `embed.js`, the postMessage protocol, the embed modes and the embed allowlist; outbound webhooks; the public read API (`/api/v1/public/matches/upcoming`, `/leaderboards/current`, `/matches/:code/result`); a call linked to one match (`matches.host_call_ref`); the explicit account-link flow.
