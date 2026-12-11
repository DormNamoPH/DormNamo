-- 008: Messages. A chat is about a deal on a place, as on the original site.
-- Run once, as the app user:
--   psql -U dormnamo -d dormnamo -h localhost -f sql/008_messages.sql
--
-- Built for every phase, so later ones need no table rewrites:
--   phase 1  "dm" chats between a student and a landowner about one listing; text messages
--            and the "interest" card that opens a chat
--   phase 2  "offer" messages (details in `data`) and the deal status moving
--   phase 3  "group" chats: one per place, the landowner and the tenants who agreed a deal
--   phase 4  "photo" messages
-- The server checks every rule (who may read or post where). The browser never reaches here.

BEGIN;

CREATE TABLE threads (
  id          serial PRIMARY KEY,
  kind        text NOT NULL CHECK (kind IN ('dm', 'group')),
  -- the place the chat is about. Deleting the listing deletes its chats.
  listing_id  integer NOT NULL REFERENCES listings (id) ON DELETE CASCADE,
  -- where the deal is: a dm starts at 'inquiry'. A group has no deal, so NULL.
  status      text CHECK (status IN ('inquiry', 'negotiating', 'agreed', 'declined')),
  created_at  timestamptz NOT NULL DEFAULT now(),
  -- bumped by every new message, so the newest chat sorts first
  updated_at  timestamptz NOT NULL DEFAULT now()
);

-- Who is in each chat, as what, and how far they have read. Reading rights come from here.
CREATE TABLE thread_members (
  thread_id     integer NOT NULL REFERENCES threads (id) ON DELETE CASCADE,
  -- deleting a person takes them out of every chat
  user_id       text NOT NULL REFERENCES "user" ("id") ON DELETE CASCADE,
  role          text NOT NULL CHECK (role IN ('student', 'owner')),
  -- messages after this are unread for this person
  last_read_at  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (thread_id, user_id)
);

CREATE TABLE messages (
  id          serial PRIMARY KEY,
  thread_id   integer NOT NULL REFERENCES threads (id) ON DELETE CASCADE,
  -- NULL for a system line ("Maria joined the group"); a deleted person's messages go with them
  sender_id   text REFERENCES "user" ("id") ON DELETE CASCADE,
  kind        text NOT NULL CHECK (kind IN ('text', 'interest', 'offer', 'system', 'photo')),
  body        text NOT NULL DEFAULT '' CHECK (char_length(body) <= 2000),
  -- extra facts for a card: an offer's rent and move-in date, a photo's address
  data        jsonb NOT NULL DEFAULT '{}',
  created_at  timestamptz NOT NULL DEFAULT now()
);

-- at most one deal chat per student per place: asking again reopens the same chat
CREATE TABLE dm_keys (
  listing_id  integer NOT NULL REFERENCES listings (id) ON DELETE CASCADE,
  student_id  text NOT NULL REFERENCES "user" ("id") ON DELETE CASCADE,
  thread_id   integer NOT NULL UNIQUE REFERENCES threads (id) ON DELETE CASCADE,
  PRIMARY KEY (listing_id, student_id)
);

CREATE INDEX thread_members_user_idx ON thread_members (user_id);
CREATE INDEX messages_thread_idx     ON messages (thread_id, id);
-- the hourly sending limit counts one person's recent messages
CREATE INDEX messages_sender_idx     ON messages (sender_id, created_at);

COMMIT;
