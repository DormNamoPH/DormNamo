-- 005: who owns a listing, and whether students can see it yet.
-- Run once, as the app user:
--   psql -U dormnamo -d dormnamo -h localhost -f sql/005_listing_owner.sql

BEGIN;

ALTER TABLE listings
  -- who may edit it. NULL = nobody: the 13 places taken from Google Maps.
  -- Deleting a person deletes the listings they added.
  ADD COLUMN owner_id text REFERENCES "user" ("id") ON DELETE CASCADE,

  -- new listings wait for a check before students see them
  ADD COLUMN status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('draft', 'pending', 'published'));

-- the places already here came from Google Maps and are public
UPDATE listings SET status = 'published' WHERE owner_id IS NULL;

CREATE INDEX listings_owner_id_idx ON listings (owner_id);
CREATE INDEX listings_status_idx   ON listings (status);

COMMIT;
