CREATE TABLE listings (
  id          serial PRIMARY KEY,
  name        text NOT NULL,
  area        text,
  type        text NOT NULL CHECK (type IN ('Dormitory', 'Boarding house', 'Apartment')),
  distance_km numeric(4,2),
  rent        integer CHECK (rent > 0),   -- NULL = not published; never guess
  rating      numeric(2,1),
  created_at  timestamptz NOT NULL DEFAULT now()
);

INSERT INTO listings (name, area, type, distance_km, rent, rating) VALUES
  ('Test Dorm from the database', 'Tibanga', 'Dormitory', 0.4, NULL, NULL);