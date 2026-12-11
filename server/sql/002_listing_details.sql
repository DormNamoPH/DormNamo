-- 002: the rest of the fields the room cards and details dialog show.
-- Run once, as the app user:
--   psql -U dormnamo -d dormnamo -h localhost -f sql/002_listing_details.sql

ALTER TABLE listings
  ADD COLUMN rating_count integer CHECK (rating_count >= 0), -- how many Google reviews
  ADD COLUMN contact      text,                              -- phone number as written
  ADD COLUMN amenities    text[] NOT NULL DEFAULT '{}',      -- e.g. {"CR inside","Aircon"}
  ADD COLUMN school       text   NOT NULL DEFAULT 'MSU-IIT', -- the campus it is near
  ADD COLUMN description  text,                              -- the listing's own words
  ADD COLUMN maps_url     text;                              -- link to the place on Google Maps
