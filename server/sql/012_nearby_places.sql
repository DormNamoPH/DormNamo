-- 012: Nearby places and walking routes, for the map on a room page.
-- Run once, as the app user:
--   psql -U dormnamo -d dormnamo -h localhost -f sql/012_nearby_places.sql
--
-- `places` is a copy of shops, food, pharmacies and banks from OpenStreetMap, filled by
-- `npm run fetch-places` (Overpass asks apps not to query it live). `routes` keeps each walking
-- route from a listing to a place once it has been worked out, so the routing service is asked
-- about each pair only once.

BEGIN;

CREATE TABLE places (
  osm_id     text PRIMARY KEY,                -- "node/123", the same as its OpenStreetMap address
  name       text,                            -- NULL when unnamed: the page shows its kind
  kind       text NOT NULL,                   -- e.g. "Convenience store", "ATM"
  category   text NOT NULL CHECK (category IN ('convenience', 'market', 'food', 'shopping', 'health', 'money')),
  lat        double precision NOT NULL CHECK (lat BETWEEN -90 AND 90),
  lng        double precision NOT NULL CHECK (lng BETWEEN -180 AND 180),
  fetched_at timestamptz NOT NULL DEFAULT now()
);

-- "everything inside this box" is how nearby places are found
CREATE INDEX places_lat_lng ON places (lat, lng);

CREATE TABLE routes (
  listing_id integer NOT NULL REFERENCES listings (id) ON DELETE CASCADE,
  place_id   text    NOT NULL REFERENCES places (osm_id) ON DELETE CASCADE,
  -- where the listing's pin was when this was worked out: a moved pin needs a new route
  from_lat   double precision NOT NULL,
  from_lng   double precision NOT NULL,
  meters     integer NOT NULL CHECK (meters >= 0),
  seconds    integer NOT NULL CHECK (seconds >= 0),
  line       jsonb   NOT NULL,                -- [[lat, lng], ...] along the streets
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (listing_id, place_id)
);

COMMIT;
