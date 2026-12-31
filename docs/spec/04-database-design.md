# 04 — Database Design

> Part of the Seasonal Bingo Royale specification. Index: [README](README.md).
> Status of 2026-12-30: **Built** is what the migrations create (`apps/server/src/db/migrations/`, the schema itself); what was planned and is not in them is in §7.
> PostgreSQL 17. All tables in schema `sbr`. Migrations are plain SQL files run by the server's own migrator, one file per change, never edited after merge (the migrator refuses a changed checksum).

## 1. Conventions

- Primary keys: `id uuid` (random, `gen_random_uuid()` or generated in the app).
- Timestamps: `timestamptz`, UTC, columns `created_at`, `updated_at` where rows change.
- Names: `snake_case`, plural table names, FK columns `<entity>_id`.
- Enums: PostgreSQL `text` + `CHECK` constraint (easier migrations than native enums).
- JSON: `jsonb` only for versioned configuration documents and event payloads; everything that is queried or joined is a column.
- **No monetary columns anywhere** (no balance, currency, wallet, price). A migration adding one must reference a legal review (see [01-game-design.md](01-game-design.md) §1.1).
- DB roles (built, audit-3 S1): `sbr_owner` owns the schema `sbr` and everything in it and runs the migrations (`dist/cli.js migrate`, the stack's one-shot `migrate` service). After every migration it grants `sbr_app` SELECT, INSERT, UPDATE and DELETE on every table and the sequences, minus UPDATE, DELETE and TRUNCATE on `match_events` (append-only, §3.3, besides its trigger), the other append-only tables, and anything but reading the migration record (the kit's `grantAppRole` with `apps/server/src/db/appRole.ts`, K90).
  - Neither role is a superuser or may create roles or databases; both search `sbr, public` first.
  - The app starts with `SBR_MIGRATIONS=check` and refuses to start while a migration is missing.
  - `ops/kit/lib/db-roles.sql` (the kit's, sent by `sk_db_roles_apply`) creates the roles (as the container's superuser, which also makes the backups) and gives an older install's schema to the owner.
  - There is no `sbr_migrator` and no `sbr_readonly`: backups use the superuser over the container's local socket.

## 2. Entity overview

Built (every table below is created by a migration):

```
accounts ─┬─ sessions
          ├─ external_identities ── identity_providers
          ├─ role_assignments ── roles ── role_permissions
          ├─ totp_factors, recovery_codes, password_reset_tokens
          └─ badges_awarded ── badges

settings_documents ── settings_versions

matches ─┬─ match_entries (player in match)
         ├─ match_events (append-only log)  ── match_snapshots
         ├─ marks
         ├─ standings (projection)
         └─ scheduled_actions

leaderboard_periods ── league_entries
                    ├─ league_awards
                    └─ league_corrections

audit_log
website_feed, website_deleted (website mode)
schema_migrations (the migrator's record)
```

Not built: §7.

## 3. Tables

### 3.1 Identity & access

**accounts**
| Column | Type | Notes |
|---|---|---|
| id | uuid PK | |
| email | citext UNIQUE NULL | NULL for accounts that exist only through an external identity |
| email_verified_at | timestamptz NULL | |
| can_test | bool | NOT NULL DEFAULT false (migration 0027): the website's "May test" for Bingo as of the last website sign-in (K139); a tester may enter the game while it is "Coming soon" and sees test rounds |
| password_hash | text NULL | argon2id encoded string; NULL for external-only accounts |
| display_name | text NOT NULL | 3–24 chars, unique case-insensitive (`display_name_key` citext UNIQUE) |
| status | text | `active`, `suspended`, `deleted` |
| created_at, updated_at, last_login_at | timestamptz | |

**sessions** — `id uuid`, `account_id FK` (NULL for a guest session), `token_hash bytea UNIQUE`, `csrf_token text` (synchronizer token, 03 §8), `kind` (`player`/`admin`/`guest`), `created_at`, `last_seen_at`, `expires_at`, `idle_expires_at`, `last_2fa_at`, `user_agent text`, `revoked_at` (no IP address: `ip_prefix` was dropped unused in 0018, 2026-11-06). Index on `(account_id) WHERE revoked_at IS NULL`.

**identity_providers** — `id`, `kind`, `name`, `issuer` (UNIQUE), `enabled`, `created_at` (migration 0013). The website's provider (`proxy_header`, issuer = the site origin) is created at its first sign-in.

**external_identities** — `id`, `account_id FK`, `provider_id FK`, `subject text`, `last_claims jsonb` (the display name and roles of the last sign-in), `linked_at`. UNIQUE `(provider_id, subject)`.

**website_feed** — one row: the cursor of the website's account feed (migration 0015). **website_deleted** — `issuer`, `subject`, `deleted_at`: website accounts deleted, so a later sign-in is refused (0016).

**roles** — `id text PK` (`player`, `organizer`, …), `description`.
**role_permissions** — `role_id`, `permission text`; PK both.
**role_assignments** — `account_id`, `role_id`, `granted_by`, `granted_at`, `source` (`manual`/`idp_mapping`); PK `(account_id, role_id)`.

**totp_factors** — `account_id PK`, `secret_enc bytea` (sealed with the seed key, bound to the account), `confirmed_at`, `last_used_step bigint` (prevents TOTP code reuse). Built in 0019 (D60) with **recovery_codes** and **password_reset_tokens** (which also has `created_at`); `sessions.last_2fa_at` marks a session whose second step is done.
**recovery_codes** — `id`, `account_id`, `code_hash`, `used_at`.
**password_reset_tokens** — `token_hash PK`, `account_id`, `expires_at`, `used_at`, `created_at`.

**badges** — `id text PK`, `name`, `criteria jsonb` (seeded with `season-complete` only). **badges_awarded** — `account_id`, `badge_id`, `match_id`, `awarded_at`; PK `(account_id, badge_id, match_id)`. Profile figures are computed on read from `match_entries`, `matches`, `league_awards` and `badges_awarded`.

### 3.2 Configuration

Rulesets are documents, not tables: the presets are `settings_documents` (`preset:<ruleset>`), validated by `RulesetSchema` and versioned in `settings_versions`; a match keeps its own copy (`matches.ruleset_name`, `matches.ruleset`). Patterns are values inside the document. The admin area's other sections are documents too (docs/concepts/admin-area.md).

**settings_documents** — `id text PK`, `current_version int`. Documents of the first design that no code uses any more stay, because their version rows are append-only (DECISIONS.md 2026-12-25).
**settings_versions** — `document_id`, `version`, `document jsonb`, `created_by`, `created_at`, `comment text`; PK `(document_id, version)`. Append-only (trigger, migration 0021).

### 3.3 Matches

**matches**
| Column | Type | Notes |
|---|---|---|
| id | uuid PK | |
| code | text UNIQUE | short public code |
| title | text | |
| game_type | text | `royale`, `classicSeasons`, `classic` (01 §3a); default `royale` |
| mode | text | `realtime` / `async` |
| ruleset_name, ruleset | text, jsonb | the ruleset the match was opened with, frozen at lobby open (a copy of the preset's version) |
| status | text | `scheduled`, `lobby`, `running`, `finished`, `aborted` |
| starts_at | timestamptz NULL | |
| started_at, finished_at | timestamptz NULL | |
| timezone | text | for quiet hours: an IANA name, default `UTC` (0010) |
| quiet_start_hour, quiet_end_hour | smallint NULL | quiet hours of an `async` match, whole hours 0–23 in `timezone` (start inclusive, end exclusive, a start after the end wraps past midnight); both NULL without quiet hours, always NULL for `realtime` (CHECK, 0010) |
| lobby_closes_at | timestamptz NULL | when an `async` lobby starts or closes: its announced start time, else 24 h after creation (D31, D33); NULL for `realtime` matches (0012) |
| seed_commitment | bytea | sha256(seed) |
| seed_enc | bytea | AES-GCM; readable by API only when `status IN ('finished','aborted')` |
| seed_enc_version | smallint | 3: `seed_enc` sealed with the match id as AAD (written today); 2: sealed without it (matches stored before, kept as they are) |
| current_stage int, current_round int | | royale only; NULL in classic types |
| prizes | text[] | classic types: ticked prize keys from 01 §3a.1, in catalogue order; empty for royale; CHECK at most 20 keys of 1–32 characters (`sbr.prize_keys_capped`, the caps of `@sbr/contracts`) |
| counts_for_leaderboard | bool | 01 §3a.3; default true for royale, false for classic; always false for a test round |
| test_round | bool | NOT NULL DEFAULT false (migration 0027): true when the match was started while the website showed Bingo as "Coming soon", or a host or an admin switched "Test round" on at the start (K139); set at creation, never changed; counts nowhere, seen by testers, hosts and admins only |
| removed_at | timestamptz NULL | an admin's delete of a test round: the event log is append-only (§3.3), so the match is hidden; CHECK `removed_at IS NULL OR test_round` |
| draw_mode | text | `auto` or `host` (01 §5); set at creation, changed by the host during the match; default `auto` |
| missed_numbers | text | `autoMarkAfter` or `noAutoMark` (01 §6); set at creation; default `autoMarkAfter` |
| auto_mark_delay_ms | int | delay for `autoMarkAfter`; CHECK at least the ruleset's speed window; default 3000 |
| draw_interval_ms | int | interval of `auto` draws; CHECK within the ruleset's allowed range for the match mode (01 §5); default the ruleset interval |
| version | bigint | optimistic concurrency |
| created_by | uuid FK | organizer |

(`visibility` and `aborted_reason` were dropped in migration 0029: nothing read them; the abort reason is in the `matchAborted` event.)

CHECK: `game_type = 'royale'` ↔ `prizes = '{}'`; a classic type requires at least
one entry in `prizes`.

**match_entries** — `match_id`, `player_id text` (the account id; development bots have `bot-NN` and no account), `account_id` (NULL for bots), `joined_at`, `state` (`active`, `eliminated`; `left` and `kicked` were retired in migration 0029), `eliminated_at_round int NULL`, `final_place int NULL`, `score bigint`, `shield_charges int`, `seasons_activated smallint` (bitmask 4 bits), `season_complete_at_round int NULL`, `last_scoring_draw int NULL`, `last_seen_event_seq bigint` (for “while you were away”; the seq of the join when the entry is written, moved up by the away-summary fetch, 05 §2.3a). PK `(match_id, account_id)`. Index `(account_id, match_id)`.

**match_events** — `match_id`, `seq bigint`, `type text`, `payload jsonb`, `occurred_at`, `actor_account_id NULL`. PK `(match_id, seq)`. Append-only (trigger). Payload schemas per event type in `contracts/events`. Encoding version 3 (`"$v": 3` in the payload, written today) stores the seed of `lobbyOpened` and the `drawSequence` of `roundStarted` as `{ "$sealed": base64 }` (AES-256-GCM with the match id as additional authenticated data, 03 §9); version 2 payloads are sealed the same way without the match id, payloads without `$v` are version 1; both stay as written and are still read. Any other version is refused.

**match_snapshots** — `match_id`, `seq`, `state jsonb`, `created_at`. Keep last 3 per match while running; delete all but last after finish. Stored in the same encoding as the events (seed and draw order sealed).

There are no tables for rounds, cards, draws or prize awards: they live in the event log and the snapshots and are rebuilt from them (02 §5.2).

**marks** — `match_id`, `player_id`, `round_index`, `card_index`, `cell smallint`, `draw_index smallint NULL`, `received_at timestamptz`, `source` (`manual`/`auto`), `speed_bonus smallint`; PK `(match_id, player_id, round_index, card_index, cell)` (idempotent). Kept **90 days** after `received_at`, then deleted by a daily retention job (`apps/server/src/match/retention.ts`); scores, entries, standings and the event log stay.

**standings** — projection: `match_id`, `player_id`, `rank int`, `score bigint`, `seasons smallint`, `updated_seq bigint`; PK `(match_id, player_id)`; index `(match_id, rank)`. A mark writes only the marking player's row (its rank as of that moment); a round end, cut, stage or finish writes every row with the ranks (load check of 2026-11-04: rewriting all rows on every mark held up the draws).

**scheduled_actions** — `id`, `match_id`, `kind` (see the CHECK in migration 0003 and its later changes), `payload jsonb` (e.g. the draw index of a window close or auto-mark), `due_at`, `lease_owner text NULL`, `lease_until timestamptz NULL`, `attempts int`, `done_at NULL`. Partial index `(due_at) WHERE done_at IS NULL`.

### 3.4 Leaderboards

**leaderboard_periods** — `id`, `kind` (`season`/`all_time`), `name` (“Spring 2027”), `starts_at`, `ends_at NULL`, `status` (`active`/`closed`), `config jsonb` (placement-points table snapshot).
**league_entries** — `period_id`, `account_id`, `points int`, `wins int`, `season_completes int`, `matches int`, `updated_at`; PK `(period_id, account_id)`; index `(period_id, points DESC, wins DESC, season_completes DESC)`.
**league_awards** — `period_id`, `account_id`, `match_id`, `points int`, `place int`; PK `(period_id, account_id, match_id)` (idempotent: a match awards once).
**league_corrections** — `id`, `account_id`, `season_period_id`, `delta int` (not 0, within ±10 000), `reason text` (3 to 200 characters), `created_by`, `created_at`; append-only (trigger, migration 0022). Visible to the player.

`leaderboard_periods` has UNIQUE `(kind, starts_at)`, the all-time period is seeded; a season period is one calendar quarter in UTC, created on the first award in it, older active seasons closed then. Every row of an account is deleted with the account (ON DELETE CASCADE).

### 3.5 Audit

**audit_log** — `id bigserial`, `occurred_at`, `actor_account_id NULL`, `actor_roles text[]`, `action text`, `target_type`, `target_id`, `diff jsonb`, `request_id`, `prev_hash bytea`, `hash bytea`. Append-only; `sbr_app` has INSERT and SELECT only. No IP address is stored (the game keeps none, docs/PRIVACY-DATA.md; admin-area §8 (v)).

## 4. Integrity constraints worth naming

- The draw rules (an item is never drawn twice, a symbol only in `classicSeasons`, a prize to the same account once, a mark only for a drawn item) are enforced by the domain and the use cases and asserted in the tests; no table or trigger holds them, because rounds, draws and prizes are not tables.
- `match_entries.score` is updated only by the projection inside the event transaction.
- `league_awards` PK makes awarding a match twice impossible.
- `match_events`, `settings_versions`, `audit_log` and `league_corrections` are immutable by trigger.

## 5. Sizing (200 concurrent, generous)

- Per realtime match of 200 players, 5 rounds × 50 draws: ~50 000 marks, ~2 000 events. ≈ 10 MB.
- 50 matches/day → < 1 GB/month before cleanup; the `marks` rows older than 90 days are deleted.

## 6. Migrations and seed

- `apps/server/src/db/migrations/NNNN_name.sql`, written by hand and reviewed; the build copies them next to the server bundle.
- The app applies pending migrations on start, in one transaction each, and records name, SHA-256 and time in `sbr.schema_migrations`; it refuses to start when an applied migration changed.
- Seed: the roles and their permissions, the all-time league period and the `season-complete` badge (migrations); the preset documents are named by migration 0026 and take their values from the defaults in `packages/contracts/src/config/defaults/`. The first super admin is made by `sbr admin create-super` ([09-deployment-architecture.md](09-deployment-architecture.md) §5).

## 7. Not built

Planned in earlier drafts and not in the migrations: the tables `rulesets`, `ruleset_versions` and `patterns` (presets are settings documents), `player_profiles`, `leaderboard_adjustments` (replaced by `league_corrections`), `rounds`, `cards`, `draws`, `prize_awards`, `email_verification_tokens`, the chat tables (`chat_rooms`, `chat_messages`, `chat_reports`, `chat_sanctions`, `profanity_lists`), `notifications`, `push_subscriptions`, `email_digest_prefs`, `uploads`, `jwt_replay_cache`, `embed_origins`; the columns `matches.host_call_ref` and `matches.ruleset_version_id`; the identity provider columns for OIDC and a JWT handoff (client, keys, mappings).
