-- 006: photos of a listing. The files live at Cloudinary, not here; this table only
-- remembers which photo belongs to which listing, and in what order.
-- Run once, as the app user:
--   psql -U dormnamo -d dormnamo -h localhost -f sql/006_listing_photos.sql

BEGIN;

CREATE TABLE listing_photos (
  id          serial PRIMARY KEY,

  -- delete a listing and its photos go with it
  listing_id  integer NOT NULL REFERENCES listings (id) ON DELETE CASCADE,

  -- Cloudinary's own name for the file, e.g. "dormnamo/listings/12/a1b2c3".
  -- The web address is built from it in code, so the size and format can change later
  -- without touching the database. Unique: the same file is never stored twice.
  public_id   text NOT NULL UNIQUE,

  -- the picture's own shape, so a card can hold space for it before it loads
  width       integer,
  height      integer,

  -- where the photo came from, when it is not the owner's own. Shown with the photo:
  -- a borrowed picture keeps its credit, same as the Google Maps ones.
  credit      text,

  -- 0 is the cover photo shown on the card. The rest follow in order.
  position    integer NOT NULL DEFAULT 0,

  uploaded_at timestamptz NOT NULL DEFAULT now()
);

-- every read is "the photos of this listing, in order"
CREATE INDEX listing_photos_listing_idx ON listing_photos (listing_id, position);

COMMIT;
