// filters.js - pure functions for the Rooms finder: which listings match, in what order,
// and what to suggest when nothing matches. No React here, so each function is easy to test.

export const PRICE_FLOOR = 500; // the Max price slider starts at ₱500
export const BUDGETS = [1000, 1500, 2500, 4000]; // the hero's Budget menu

export const NO_FILTERS = { q: "", near: "", within: null, max: null, types: [], am: [], sort: "rec" };

// The Distance slider, in km from the listing's school. Straight-line, never walking.
export const DIST_FLOOR = 0.3; // nothing is much closer than 300 m, and a lower stop would show nothing

// The slider's top stop means "Any", half a km past the farthest place, so the farthest real
// distance is still a usable limit. At least 1 km, so the slider never collapses.
export function distanceTop(listings) {
  const far = Math.max(0, ...listings.map((h) => h.d).filter((d) => d != null));
  return Math.max(1, Math.ceil(far * 2) / 2 + 0.5);
}

// Turns a slider value into filters.within: null means "Any". Rounded to 100 m, since the
// browser hands back 0.30000000000000004.
export function distanceCap(value, top) {
  const v = Math.round(Math.min(top, Math.max(DIST_FLOOR, Number(value) || top)) * 10) / 10;
  return v >= top ? null : v;
}

// "800 m" under a km, "1.2 km" from there
export const distanceLabel = (km) => (km < 1 ? `${Math.round(km * 1000)} m` : `${km.toFixed(1)} km`);

export const SORTS = [
  { value: "rec", label: "Recommended" },
  { value: "pa", label: "Price: low to high" },
  { value: "pd", label: "Price: high to low" },
  { value: "rt", label: "Top rated" },
  { value: "ds", label: "Nearest to school" },
  // learned from the student's own hearts and hidden rooms (lib/taste.js); sorted in Rooms.jsx,
  // so filterAndSort treats it as Recommended
  { value: "fy", label: "For you" },
];

// The slider's top stop means "Any". It sits on the next ₱500 above the highest rent (listed or
// offered in the Budget menu), so the highest real rent is still a usable cap.
export function priceTop(listings) {
  const rents = listings.map((h) => h.p).filter((p) => p != null);
  const hi = Math.max(0, ...rents, ...BUDGETS);
  return Math.max(1000, Math.floor(hi / 500) * 500 + 500);
}

// Turns a slider or Budget value into filters.max: null means "Any".
export function priceCap(value, top) {
  const v = Math.min(top, Math.max(PRICE_FLOOR, Number(value) || top));
  return v >= top ? null : v;
}

export function roomTypes(listings) {
  return [...new Set(listings.map((h) => h.t).filter(Boolean))].sort();
}

// Budget rule: once a max price is set, a listing shows only if it publishes a rent at or under
// it. Places with no published rent show only at "Any"; we never guess their rent.
export function matches(h, f) {
  if (f.q && !`${h.n} ${h.a}`.toLowerCase().includes(f.q.toLowerCase())) return false;
  if (f.near && h.s !== f.near) return false;
  // Distance rule, like the budget rule: a place with no measured distance shows only at "Any"
  if (f.within != null && (h.d == null || h.d > f.within)) return false;
  if (f.max != null && (h.p == null || h.p > f.max)) return false;
  if (f.types.length && !f.types.includes(h.t)) return false;
  return f.am.every((a) => (h.am || []).includes(a));
}

// The Google average, or 0 when nobody has rated it
export function ratingScore(h) {
  return h.r && h.rc ? h.r : 0;
}

// Recommended: featured, then verified, then rating. Also the order of the hero's name strip.
export function recommended(a, b) {
  return (b.f || 0) - (a.f || 0) || (b.v || 0) - (a.v || 0) || ratingScore(b) - ratingScore(a);
}

// Listings without a rent go last in both price orders.
const COMPARE = {
  pa: (a, b) => (a.p ?? 1e9) - (b.p ?? 1e9),
  pd: (a, b) => (b.p ?? -1) - (a.p ?? -1),
  rt: (a, b) => ratingScore(b) - ratingScore(a),
  // no distance measured yet: last, like a missing rent. Subtracting null would give NaN
  // and leave the order up to chance.
  ds: (a, b) => (a.d ?? 1e9) - (b.d ?? 1e9),
  rec: recommended,
};

export function filterAndSort(listings, f) {
  return listings.filter((h) => matches(h, f)).sort(COMPARE[f.sort] || recommended);
}

export function activeCount(f) {
  return (f.q ? 1 : 0) + (f.near ? 1 : 0) + (f.within != null ? 1 : 0) + (f.max != null ? 1 : 0) + f.types.length + f.am.length;
}

const places = (n) => n + (n === 1 ? " place" : " places");

// Empty state: name the one filter that brings back the most places, like a friend would.
export function loosenHint(listings, f) {
  const tries = [];
  if (f.max != null)
    tries.push([{ max: null }, (n) => `Most owners here don't post their rent online. Slide Max price back to Any and you'll see ${places(n)} to ask about.`]);
  if (f.am.length) {
    const what = f.am.length === 1 ? `“${f.am[0]}”` : "the must-haves";
    tries.push([{ am: [] }, (n) => `Hardly anyone lists amenities yet. Untick ${what} and ${places(n)} come back, then ask the owner what's included.`]);
  }
  if (f.types.length) tries.push([{ types: [] }, (n) => `Open it up to every room type and ${places(n)} come back.`]);
  if (f.q)
    tries.push([{ q: "" }, (n) => `Nothing here is called “${f.q}”. Check the spelling, or clear the search box to see ${places(n)}.`]);
  if (f.within != null)
    tries.push([{ within: null }, (n) => `Set Distance back to Any and ${places(n)} come back. Some places aren't pinned on the map yet.`]);
  if (f.near) tries.push([{ near: "" }, (n) => `Set Near back to Any school and ${places(n)} come back.`]);

  let best = null;
  for (const [change, say] of tries) {
    const n = listings.filter((h) => matches(h, { ...f, ...change })).length;
    if (n && (!best || n > best.n)) best = { n, text: say(n) };
  }
  return best ? best.text : "Try fewer filters at once.";
}
