// nearby.js - the kinds of nearby places on a room page's map, and how walks are written.
// Pure logic, no React.

// The chips, in this order. `on` = shown when the page opens. Colours are picked to tell apart
// on the map's beige; each chip also says its name, so colour is never the only clue.
export const CATEGORIES = [
  { key: "convenience", label: "Convenience stores", color: "#2b8a3e", on: true },
  { key: "market", label: "Supermarkets & markets", color: "#e8590c", on: true },
  { key: "shopping", label: "Shopping & malls", color: "#4c6ef5", on: true },
  { key: "health", label: "Pharmacies & hospitals", color: "#e03131", on: true },
  { key: "food", label: "Food", color: "#ae3ec9", on: false },
  { key: "money", label: "Banks & ATMs", color: "#0c8599", on: false },
];

export const colorOf = (category) => CATEGORIES.find((c) => c.key === category)?.color ?? "#495057";

// "420 m" under a km, "1.2 km" from there
export const metres = (m) => (m < 1000 ? `${Math.round(m / 10) * 10} m` : `${(m / 1000).toFixed(1)} km`);

// The router's time is for an even walking pace; nobody walks to the second, so "about".
export const walkTime = (seconds) => `about ${Math.max(1, Math.round(seconds / 60))} min walk`;

// What a place is called on the page: its name, or what it is when it has none
export const placeName = (p) => p.name || p.kind;

// The nearest place of each shown category, for the list under the chips. Nearest first: the
// server sends places in that order, so the first of each category found is its nearest.
export function nearestEach(places, shown) {
  const first = {};
  for (const p of places) if (shown.includes(p.category) && !first[p.category]) first[p.category] = p;
  return Object.values(first).sort((a, b) => a.meters - b.meters);
}
