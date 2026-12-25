-- @file   apps/server/src/db/migrations/0029_drop_dead_schema.sql
-- @brief  Remove what no code reads or writes: two match columns, two entry states, two role rows.
--
-- Responsibility: `matches.visibility` and `matches.aborted_reason` (the abort reason lives in the
--                 event log), the entry states 'left' and 'kicked' (only 'active' and 'eliminated'
--                 are written, ../../match/projections), and the roles `security_admin` and
--                 `moderator` (folded into super_admin / dormant, admin-area §8 (f)). A role row
--                 goes only while no account holds it: an account is never touched, and a role
--                 someone holds stays. An entry in a retired state becomes 'eliminated'. The
--                 settings documents of 0001 that no code reads stay: their version rows are
--                 append-only (0021), so they cannot be removed without lifting that protection.
-- Spec:           docs/spec/04-database-design.md §3.1, §3.3

ALTER TABLE sbr.matches DROP COLUMN visibility;
ALTER TABLE sbr.matches DROP COLUMN aborted_reason;

UPDATE sbr.match_entries SET state = 'eliminated' WHERE state IN ('left', 'kicked');
ALTER TABLE sbr.match_entries DROP CONSTRAINT match_entries_state_check;
ALTER TABLE sbr.match_entries
    ADD CONSTRAINT match_entries_state_check CHECK (state IN ('active', 'eliminated'));

DELETE FROM sbr.roles r
 WHERE r.id IN ('security_admin', 'moderator')
   AND NOT EXISTS (SELECT 1 FROM sbr.role_assignments a WHERE a.role_id = r.id);
