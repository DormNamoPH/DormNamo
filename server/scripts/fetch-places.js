// Copies shops, food, pharmacies and banks around Iligan from OpenStreetMap into `places`, for the
// "nearby places" on a room page.
//
//   npm run fetch-places
//
// Why a copy: Overpass, the free service that searches OpenStreetMap, asks public sites not to
// query it on every page view. One query for the whole area, once a month, is well within its
// rules, and the room pages then never wait on it. Safe to run any time; run it monthly.
//
// Places still on the map are updated, new ones added, and ones gone from the map removed
// (with their saved routes).
import { db } from "../db.js";

const OVERPASS = "https://overpass-api.de/api/interpreter";
// The same box the API allows pins in (schemas.js): every listing is inside it
const BOX = "7.9,123.9,8.5,124.6"; // south, west, north, east

// OpenStreetMap tag -> [category, what the page calls it]. Only these are fetched.
const KINDS = {
  "shop=convenience": ["convenience", "Convenience store"],
  "shop=supermarket": ["market", "Supermarket"],
  "amenity=marketplace": ["market", "Market"],
  "amenity=restaurant": ["food", "Restaurant"],
  "amenity=fast_food": ["food", "Fast food"],
  "amenity=cafe": ["food", "Café"],
  "amenity=food_court": ["food", "Food court"],
  "shop=bakery": ["food", "Bakery"],
  "shop=mall": ["shopping", "Mall"],
  "shop=department_store": ["shopping", "Department store"],
  "shop=variety_store": ["shopping", "Variety store"],
  "shop=general": ["shopping", "General store"],
  "shop=clothes": ["shopping", "Clothes shop"],
  "amenity=pharmacy": ["health", "Pharmacy"],
  "shop=chemist": ["health", "Pharmacy"],
  "amenity=hospital": ["health", "Hospital"],
  "amenity=clinic": ["health", "Clinic"],
  "amenity=doctors": ["health", "Doctor"],
  "amenity=bank": ["money", "Bank"],
  "amenity=atm": ["money", "ATM"],
};

// One Overpass query: every node, way and area with one of those tags inside the box.
// `out center` gives a way (a building drawn as an outline) one point in its middle.
function query() {
  const byKey = {};
  for (const tag of Object.keys(KINDS)) {
    const [key, value] = tag.split("=");
    (byKey[key] ??= []).push(value);
  }
  const lines = Object.entries(byKey).map(([key, values]) => `nwr["${key}"~"^(${values.join("|")})$"](${BOX});`);
  return `[out:json][timeout:120];\n(\n${lines.join("\n")}\n);\nout tags center;`;
}

// One Overpass element -> one row, or null if it is not one we show
function toRow(e) {
  const t = e.tags ?? {};
  const tag = ["shop", "amenity"].map((k) => `${k}=${t[k]}`).find((k) => KINDS[k]);
  if (!tag) return null;
  const lat = e.lat ?? e.center?.lat;
  const lng = e.lon ?? e.center?.lon;
  if (lat == null || lng == null) return null;
  const [category, kind] = KINDS[tag];
  // an unnamed ATM is still an ATM; the brand is the next best name ("7-Eleven")
  const name = (t.name || t.brand || "").trim().slice(0, 120) || null;
  return { id: `${e.type}/${e.id}`, name, kind, category, lat, lng };
}

console.log("Asking Overpass for places around Iligan…");
const res = await fetch(OVERPASS, {
  method: "POST",
  // Overpass asks for a User-Agent that says who is asking
  headers: { "User-Agent": "DormNamo/1.0 (student housing site, Iligan City)" },
  body: new URLSearchParams({ data: query() }),
  signal: AbortSignal.timeout(180_000),
});
if (!res.ok) {
  console.error(`Overpass answered ${res.status}. Nothing was changed; try again later.`);
  process.exit(1);
}
const rows = (await res.json()).elements.map(toRow).filter(Boolean);
if (rows.length < 50) {
  // a half-empty answer would delete most places: keep what we have instead
  console.error(`Only ${rows.length} places came back, which looks wrong. Nothing was changed.`);
  process.exit(1);
}

// All or nothing: a failure halfway leaves the old copy as it was
const client = await db.connect();
try {
  await client.query("BEGIN");
  // one statement per 500 rows; $1, $2... as always
  for (let i = 0; i < rows.length; i += 500) {
    const batch = rows.slice(i, i + 500);
    const holes = batch.map((_, j) => `($${j * 6 + 1}, $${j * 6 + 2}, $${j * 6 + 3}, $${j * 6 + 4}, $${j * 6 + 5}, $${j * 6 + 6}, now())`);
    await client.query(
      `insert into places (osm_id, name, kind, category, lat, lng, fetched_at) values ${holes.join(", ")}
       on conflict (osm_id) do update set name = excluded.name, kind = excluded.kind, category = excluded.category,
              lat = excluded.lat, lng = excluded.lng, fetched_at = excluded.fetched_at`,
      batch.flatMap((r) => [r.id, r.name, r.kind, r.category, r.lat, r.lng])
    );
  }
  // gone from the map (or no longer a kind we show): their routes go with them
  const gone = await client.query("delete from places where not (osm_id = any($1))", [rows.map((r) => r.id)]);
  await client.query("COMMIT");

  const count = {};
  for (const r of rows) count[r.category] = (count[r.category] ?? 0) + 1;
  console.log(`Saved ${rows.length} places (${Object.entries(count).map(([k, n]) => `${k} ${n}`).join(", ")}).`);
  console.log(`Removed ${gone.rowCount} that are no longer on the map.`);
} catch (err) {
  await client.query("ROLLBACK");
  console.error("Saving failed, nothing was changed:", err.message);
  process.exitCode = 1;
} finally {
  client.release();
  await db.end();
}
