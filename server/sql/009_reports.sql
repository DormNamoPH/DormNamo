-- 009: Reports. A signed-in person flags a listing, or a chat they are in, for an admin to look at.
-- Run once, as the app user:
--   psql -U dormnamo -d dormnamo -h localhost -f sql/009_reports.sql
--
-- A report points at exactly one thing: a listing or a chat. Reporting a chat is also what lets
-- an admin read it; no other chat is ever open to an admin.
-- The server checks every rule (who may report what, how often). The browser never reaches here.

BEGIN;

CREATE TABLE reports (
  id           serial PRIMARY KEY,
  -- deleting a person deletes the reports they made
  reporter_id  text NOT NULL REFERENCES "user" ("id") ON DELETE CASCADE,
  listing_id   integer REFERENCES listings (id) ON DELETE CASCADE,
  thread_id    integer REFERENCES threads (id) ON DELETE CASCADE,
  -- which reasons fit which target is the server's call (schemas.js); here, only the known ones
  reason       text NOT NULL CHECK (reason IN ('scam', 'wrong_info', 'unavailable', 'harassment', 'other')),
  note         text CHECK (char_length(note) BETWEEN 1 AND 500),
  -- open until an admin decides: 'closed' (nothing to do, or handled) or 'actioned' (taken down)
  status       text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'closed', 'actioned')),
  created_at   timestamptz NOT NULL DEFAULT now(),
  resolved_at  timestamptz,
  -- an admin who is later deleted leaves the decision standing
  resolved_by  text REFERENCES "user" ("id") ON DELETE SET NULL,
  -- exactly one target
  CHECK ((listing_id IS NULL) <> (thread_id IS NULL))
);

-- one open report per person per thing: pressing Report twice adds nothing
CREATE UNIQUE INDEX reports_one_open_listing ON reports (reporter_id, listing_id)
  WHERE status = 'open' AND listing_id IS NOT NULL;
CREATE UNIQUE INDEX reports_one_open_thread ON reports (reporter_id, thread_id)
  WHERE status = 'open' AND thread_id IS NOT NULL;
-- the admin's list is the open ones, oldest first; the daily limit counts one person's recent reports
CREATE INDEX reports_open_idx ON reports (created_at) WHERE status = 'open';
CREATE INDEX reports_reporter_idx ON reports (reporter_id, created_at);

COMMIT;
