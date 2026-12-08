-- @file   apps/server/src/db/migrations/0028_player_figures.sql
-- @brief  The player figure's code (kit K153): kept with the sign-in and with the player in a match.
--
-- Responsibility: the website sends a member's figure as a short code at sign-in
--                 (X-Acting-User-Figure, kit identityFrom; only a code the kit's parseFigure accepts).
--                 `sessions.figure` carries it from the sign-in to the next join and goes with the
--                 session; `match_entries.figure` keeps it with the player in that match, written
--                 with the join (../../match/projections). Nothing else stores it; a player without a
--                 code shows the kit's random figure from a stable seed (../../view/playerFigures). The
--                 checks hold a code's shape only: lower-case letters and digits, at most 64.
-- Spec:           docs/spec/07-integration-architecture.md §2.3; docs/PRIVACY-DATA.md

ALTER TABLE sbr.sessions ADD COLUMN figure text CHECK (figure ~ '^[0-9a-z]{1,64}$');
ALTER TABLE sbr.match_entries ADD COLUMN figure text CHECK (figure ~ '^[0-9a-z]{1,64}$');
