// nearby.js - the kinds of nearby places on a room page's map, and how walks are written.
// Pure logic, no React.

// The chips, in this order. `on` = shown when the page opens. Colours are picked to tell apart
// on the map's beige; each also has an icon (one SVG path, 24x24, drawn as a white line), so
// colour is never the only clue on the map either. Paths, not JSX: Leaflet's pins take HTML text.
// Each path's drawn box is centred on 12,12, or it looks off-centre in its circle.
export const CATEGORIES = [
  { key: "convenience", label: "Convenience stores", color: "#2b8a3e", on: true, icon: "M5 10v9h14v-9M4 10l1.5-5h13l1.5 5zM10 19v-4.5h4V19" },
  { key: "market", label: "Supermarkets & markets", color: "#e8590c", on: true, icon: "M3.5 4.5h2.5l2 10h10.5l2-7H7M9.5 19.5h.01M17.5 19.5h.01" },
  { key: "shopping", label: "Shopping & malls", color: "#4c6ef5", on: true, icon: "M5 8.5h14l-1 11.5H6zM9 8.5V7a3 3 0 0 1 6 0v1.5" },
  { key: "health", label: "Pharmacies & hospitals", color: "#e03131", on: true, icon: "M12 5.5v13M5.5 12h13" },
  { key: "food", label: "Food", color: "#ae3ec9", on: false, icon: "M7.25 4v6a2 2 0 0 0 4 0V4M9.25 12v8M16.75 20V4c-1.8 1.2-2.5 3.5-2.5 6.5 0 1.5.8 2.5 2.5 2.5" },
  { key: "money", label: "Banks & ATMs", color: "#0c8599", on: false, icon: "M3.5 9.25 12 4.75l8.5 4.5M6 10.25v7M10 10.25v7M14 10.25v7M18 10.25v7M4 19.25h16" },
];

const kind = (category) => CATEGORIES.find((c) => c.key === category);
export const colorOf = (category) => kind(category)?.color ?? "#495057";
export const iconOf = (category) => kind(category)?.icon ?? "M12 12h.01"; // unknown kind: a plain dot

// "420 m" under a km, "1.2 km" from there; a no-break space, so it never splits over two lines
export const metres = (m) => (m < 1000 ? `${Math.round(m / 10) * 10}\u00a0m` : `${(m / 1000).toFixed(1)}\u00a0km`);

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
