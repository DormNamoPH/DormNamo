// distance.js - how far a place is from a school, in a straight line. Pure logic, no React.
//
// A listing carries `pin` ({ lat, lng } or null) and `d`, the km typed in for its own school `s`.
// A distance is only ever measured or typed in, never guessed:
//   1. place pinned and school pinned: measure it
//   2. otherwise, the listing's own school: the typed-in `d`, which may be null
//   3. otherwise: null (unknown), so the Distance slider hides it, as with a missing rent
import { SCHOOL_PINS } from "../data/houses.js";

const EARTH_KM = 6371;
const rad = (deg) => (deg * Math.PI) / 180;

// Straight-line km between two pins (the haversine formula: the distance over the curve of
// the Earth, which at a few km is the same as on a flat map to within metres)
export function kmBetween(a, b) {
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_KM * Math.asin(Math.sqrt(h));
}

// km from `school` to place `h`, or null when nobody knows
export function kmFrom(h, school) {
  const campus = SCHOOL_PINS[school];
  // rounded to 100 m: the slider moves in 100 m steps, and a pin is not more exact than that
  if (h.pin && campus) return Math.round(kmBetween(h.pin, campus) * 10) / 10;
  return h.s === school ? h.d : null;
}

// The listings as the page should show them when Near is set to `near` ("" = any school).
// With a school chosen, every place is measured from that school and says so (`s` becomes
// that school), so the cards, the Distance slider and "Nearest to school" need no changes.
// A place with no distance from it keeps its own `s`, so the Near filter still leaves it out.
export function withDistances(listings, near) {
  return listings.map((h) => {
    const school = near || h.s;
    const d = kmFrom(h, school);
    return d == null ? { ...h, d: null } : { ...h, d, s: school };
  });
}
