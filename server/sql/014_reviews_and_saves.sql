-- 014: Tenant reviews, and saved rooms on the server.
-- Run once, as the app user:
--   psql -U dormnamo -d dormnamo -h localhost -f sql/014_reviews_and_saves.sql
--
-- Reviews: only a student whose deal on the place was agreed in a DormNamo chat may write one
-- (the server checks; see reviews.js). One per student per place, editable. They show at once;
-- anyone signed in can report one, and an admin can take it down. The landowner may post one
-- public reply under each. These are DormNamo's own ratings, never mixed with Google's.
--
-- Saves: a signed-in student's hearts, so they follow them to another device and the room page
-- can say how many students saved a place. Only the count is ever shown, never who.

BEGIN;

CREATE TABLE reviews (
  id              serial PRIMARY KEY,
  -- deleting the place, or the student's account, deletes the review
  listing_id      integer NOT NULL REFERENCES listings (id) ON DELETE CASCADE,
  author_id       text NOT NULL REFERENCES "user" ("id") ON DELETE CASCADE,
  -- 1 to 5 stars overall; the four topics are optional
  overall         smallint NOT NULL CHECK (overall BETWEEN 1 AND 5),
  water           smallint CHECK (water BETWEEN 1 AND 5),
  noise           smallint CHECK (noise BETWEEN 1 AND 5),
  landlord        smallint CHECK (landlord BETWEEN 1 AND 5),
  walk            smallint CHECK (walk BETWEEN 1 AND 5),
  body            text NOT NULL CHECK (char_length(body) BETWEEN 1 AND 2000),
  -- the landowner's one public answer
  reply           text CHECK (char_length(reply) BETWEEN 1 AND 1000),
  replied_at      timestamptz,
  -- set when an admin takes it down after a report: hidden from everyone but its author, who
  -- sees why. Kept, not deleted, so the report it came from still says what it was about.
  removed_reason  text CHECK (char_length(removed_reason) BETWEEN 3 AND 300),
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now(),
  UNIQUE (listing_id, author_id)
);
CREATE INDEX reviews_author_idx ON reviews (author_id);

-- A report can now point at a review too: still exactly one target.
ALTER TABLE reports
  ADD COLUMN review_id integer REFERENCES reviews (id) ON DELETE CASCADE,
  DROP CONSTRAINT reports_check,
  ADD CONSTRAINT reports_one_target CHECK (num_nonnulls(listing_id, thread_id, review_id) = 1);
CREATE UNIQUE INDEX reports_one_open_review ON reports (reporter_id, review_id)
  WHERE status = 'open' AND review_id IS NOT NULL;

CREATE TABLE saves (
  user_id     text NOT NULL REFERENCES "user" ("id") ON DELETE CASCADE,
  listing_id  integer NOT NULL REFERENCES listings (id) ON DELETE CASCADE,
  created_at  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, listing_id)
);
-- the count per place, for every listing on the page at once
CREATE INDEX saves_listing_idx ON saves (listing_id);

COMMIT;
