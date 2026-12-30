-- @file   apps/server/src/db/migrations/0027_test_rounds.sql
-- @brief  Test rounds (K139): a match started while the website shows Bingo as "Coming soon".
--
-- Responsibility: sbr.matches.test_round, set when the match is created and never updated,
--                 false for every match that exists (so no old match becomes a test round);
--                 sbr.matches.removed_at, set by an admin's "delete" of a test round (the event
--                 log is append-only, so a deleted test round is hidden and not erased; only a
--                 row with test_round set may get it); sbr.accounts.can_test, the website's
--                 "May test" for Bingo as last seen at the account's sign-in (false until then).
-- Spec:           docs/spec/04-database-design.md §3.3; docs/concepts/kit-adoption.md §19

ALTER TABLE sbr.matches ADD COLUMN test_round boolean NOT NULL DEFAULT false;
ALTER TABLE sbr.matches ADD COLUMN removed_at timestamptz;
ALTER TABLE sbr.matches ADD CONSTRAINT matches_removed_is_test
  CHECK (removed_at IS NULL OR test_round);
ALTER TABLE sbr.accounts ADD COLUMN can_test boolean NOT NULL DEFAULT false;
