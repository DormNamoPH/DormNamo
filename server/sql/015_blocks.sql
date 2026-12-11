-- 015: One person blocks another.
-- Run once, as the app user:
--   psql -U dormnamo -d dormnamo -h localhost -f sql/015_blocks.sql
--
-- A block closes every direct chat between the two, both ways, and stops "I'm interested" from
-- opening a new one. Group chats, listings and reviews are not touched. Only the blocker sees
-- that it is a block; the other person sees a closed chat (messages.js).

BEGIN;

CREATE TABLE blocks (
  blocker_id  text NOT NULL REFERENCES "user" ("id") ON DELETE CASCADE,
  blocked_id  text NOT NULL REFERENCES "user" ("id") ON DELETE CASCADE,
  created_at  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (blocker_id, blocked_id),
  CHECK (blocker_id <> blocked_id)
);

-- "has anyone blocked me?" is asked from the other side of the key
CREATE INDEX blocks_blocked ON blocks (blocked_id);

COMMIT;
