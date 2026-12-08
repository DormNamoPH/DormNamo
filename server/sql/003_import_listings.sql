-- 003: the 13 real places from web/src/data/houses.js (Google Maps data), replacing the test rows.
-- Generated once from houses.js; edit the database with new migrations, not this file.
-- Run once, as the app user:
--   psql -U dormnamo -d dormnamo -h localhost -f sql/003_import_listings.sql

BEGIN; -- all or nothing: if any row fails, nothing changes

DELETE FROM listings; -- the test rows from 001

-- Same ids as houses.js, so the database and the page's fallback data agree.
-- A contact with no digits ("Not listed") is stored as NULL: missing means NULL, never a placeholder.
INSERT INTO listings
  (id, name, area, type, distance_km, rent, rating, rating_count,
   contact, amenities, school,
   description,
   maps_url)
VALUES
  (1, 'Shades of Gray Boarding House', 'Purok 11-A', 'Boarding house', 0.3, NULL, 5, 2,
   '+63 955 801 7633', '{}', 'MSU-IIT',
   'Boarding house near MSU-IIT. Rent, rules and amenities are not published online; contact the owner. Distance is approximate (straight line).',
   'https://maps.google.com/?cid=15221126364451988573'),
  (2, 'JR Boys Boarding House', 'West Bend St', 'Boarding house', 0.3, NULL, 4.1, 9,
   NULL, '{}', 'MSU-IIT',
   'Boarding house for boys near the campus. Several Google reviewers report very weak internet. Rent not published. Distance is approximate (straight line).',
   'https://maps.google.com/?cid=4293044795033112767'),
  (3, 'T&D Dormitory', 'Purok 17', 'Dormitory', 0.3, NULL, 5, 1,
   '+63 917 320 5777', '{}', 'MSU-IIT',
   'Dormitory near MSU-IIT. Rent, rules and amenities are not published online; contact the owner. Distance is approximate (straight line).',
   'https://maps.google.com/?cid=16141211749888586219'),
  (4, 'Amerah Dormitory', 'San Miguel', 'Dormitory', 0.5, NULL, 4.6, 5,
   NULL, '{}', 'MSU-IIT',
   'Dormitory in San Miguel near MSU-IIT. Rent, rules and amenities are not published online. Distance is approximate (straight line).',
   'https://maps.google.com/?cid=8059142077211554064'),
  (5, 'Gonzales-Deanon Boarding House D', 'Atis St', 'Boarding house', 0.3, 4000, 4.3, 7,
   NULL, ARRAY['CR inside', 'Wi-Fi hotspot', 'Washing machines', 'Water dispenser', 'Motorcycle parking'], 'MSU-IIT',
   'Whole room with a private bathroom. Rent and amenities are as reported by a Google reviewer, so please confirm with the owner. Distance is approximate (straight line).',
   'https://maps.google.com/?cid=11666300241217549446'),
  (6, 'St. Gerard Dormitory', 'Purok 17', 'Dormitory', 0.2, NULL, 5, 2,
   '+63 936 187 1986', '{}', 'MSU-IIT',
   'Dormitory near MSU-IIT. Rent, rules and amenities are not published online; contact the owner. Distance is approximate (straight line).',
   'https://maps.google.com/?cid=6280096357002306547'),
  (7, 'Brylle''s Dormitory', 'Tibanga', 'Dormitory', 0.2, NULL, 5, 1,
   NULL, '{}', 'MSU-IIT',
   'Dormitory near MSU-IIT. Rent, rules and amenities are not published online. Distance is approximate (straight line).',
   'https://www.google.com/maps/search/Brylle''s+Dormitory+Iligan+City'),
  (8, 'Saada Ladies Dormitory', 'Jamille Sheker Rd', 'Dormitory', 0.8, NULL, 4.5, 11,
   '+63 976 011 4276', '{}', 'MSU-IIT',
   'Ladies'' dormitory (name suggests female-only; confirm). Rent and amenities are not published online. Distance is approximate (straight line).',
   'https://maps.google.com/?cid=3034594474124705108'),
  (9, 'MB Ladies Dormitory', 'M. Obach St', 'Dormitory', 1.3, NULL, 5, 1,
   '+63 961 516 5298', '{}', 'MSU-IIT',
   'Ladies'' dormitory (name suggests female-only; confirm). Rent and amenities are not published online. Distance is approximate (straight line).',
   'https://maps.google.com/?cid=2250755492067725672'),
  (10, 'Flora''s Residence Hall', 'White Plains St', 'Dormitory', 0.6, NULL, 5, 1,
   '+63 915 278 0331', '{}', 'MSU-IIT',
   'Residence hall near MSU-IIT. A Google reviewer describes it as peaceful and secure. Rent not published. Distance is approximate (straight line).',
   'https://maps.google.com/?cid=13676722370361259378'),
  (11, 'Uy Pad Residences', 'Miguelito Sheker Ln', 'Apartment', 0.6, NULL, 5, 4,
   '+63 930 425 7618', '{}', 'MSU-IIT',
   'Apartment-style pads. Reviewers mention friendly neighbors and walkable restaurants, shops and a church. Rent not published. Distance is approximate (straight line).',
   'https://maps.google.com/?cid=6245106056044571615'),
  (12, 'M Residences', 'Champaca St', 'Apartment', 1.1, NULL, 4.6, 9,
   NULL, ARRAY['Parking', 'Gated'], 'MSU-IIT',
   'Pods and apartments. Reviewers mention a gate, parking and security. Rent not published. Distance is approximate (straight line).',
   'https://maps.google.com/?cid=9061563678893465072'),
  (13, 'Valera Residence Hall', 'Champaca St', 'Dormitory', 1.2, NULL, 3.7, 3,
   '+63 917 617 8053', '{}', 'MSU-IIT',
   'Residence hall on Champaca St. Rent, rules and amenities are not published online. Distance is approximate (straight line).',
   'https://maps.google.com/?cid=9469455030104355457');

-- ids were set by hand above, so tell the id counter to carry on after the highest one
SELECT setval('listings_id_seq', (SELECT max(id) FROM listings));

COMMIT;
