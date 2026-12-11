-- 011: Where a place is, as a pin on the map.
-- Run once, as the app user:
--   psql -U dormnamo -d dormnamo -h localhost -f sql/011_listing_location.sql
--
-- The owner drops the pin in the listing form; an admin pins the places taken from Google Maps.
-- Both NULL means "not pinned yet": the room page then shows no map, and distances fall back to
-- distance_km. A pin is public, like the address.

BEGIN;

ALTER TABLE listings
  ADD COLUMN lat double precision CHECK (lat BETWEEN -90 AND 90),
  ADD COLUMN lng double precision CHECK (lng BETWEEN -180 AND 180),
  -- half a pin is no pin: both or neither
  ADD CONSTRAINT listings_pin_whole CHECK ((lat IS NULL) = (lng IS NULL));

COMMIT;
