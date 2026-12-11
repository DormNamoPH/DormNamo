-- 013: An admin can suspend an account.
-- Run once, as the app user:
--   psql -U dormnamo -d dormnamo -h localhost -f sql/013_suspensions.sql
--
-- A suspended account cannot sign in (auth.js refuses the session), its listings leave the site
-- (but stay in the database, so lifting the suspension brings them back as they were), and a
-- direct chat with it is read-only. Set and lifted from the admin's desk (reports.js).

BEGIN;

ALTER TABLE "user"
  ADD COLUMN suspended_at     timestamptz,  -- NULL = not suspended
  ADD COLUMN suspended_reason text CHECK (char_length(suspended_reason) BETWEEN 3 AND 300),
  ADD COLUMN suspended_by     text REFERENCES "user" ("id") ON DELETE SET NULL,
  -- a reason only with a suspension, and every suspension has one
  ADD CONSTRAINT user_suspension_whole CHECK ((suspended_at IS NULL) = (suspended_reason IS NULL));

COMMIT;
