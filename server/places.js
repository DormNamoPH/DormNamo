import { Hono } from "hono";
import { db } from "./db.js";
import { LIVE } from "./listings.js";

// Nearby places and walking routes for a room page's map. The promise each route keeps is in
// docs/api.md, "Nearby places". Places are our own copy from OpenStreetMap (scripts/fetch-places.js);
// routes come from FOSSGIS's walking router, asked by this server, never by the browser, so a
// visitor's address is not sent to them. Each route is kept, so each pair is asked about once.
export const places = new Hono();

const RADIUS_KM = 1; // "nearby" means within 1 km in a straight line
const PER_CATEGORY = 20; // the nearest 20 of each; one more is fetched to know there are "20+"
const ROUTER = "https://routing.openstreetmap.de/routed-foot/route/v1/driving";

const EARTH_KM = 6371;
const rad = (deg) => (deg * Math.PI) / 180;
// straight-line km between two points (haversine; the same formula as web/src/lib/distance.js)
function kmBetween(a, b) {
  const h = Math.sin(rad(b.lat - a.lat) / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2;
  return 2 * EARTH_KM * Math.asin(Math.sqrt(h));
}

const oops = (c) => c.json({ error: "Database is not answering." }, 503);

// A published listing's pin, or an error answer. Nearby places are part of the public room page,
// so only what the public can see is served.
async function pinOf(c) {
  const id = Number(c.req.param("id"));
  if (!Number.isInteger(id)) return { no: c.json({ error: "Unknown listing." }, 404) };
  const { rows } = await db.query(`select id, lat, lng from listings where id = $1 and ${LIVE}`, [id]);
  if (!rows.length) return { no: c.json({ error: "Unknown listing." }, 404) };
  if (rows[0].lat == null) return { no: c.json({ error: "This place is not pinned on the map yet." }, 409) };
  return { id, pin: { lat: rows[0].lat, lng: rows[0].lng } };
}

// Every place within RADIUS_KM, nearest first. A square around the pin narrows it down in the
// database (1 degree of latitude is about 111 km); the exact distance is worked out here.
async function around(pin) {
  const dLat = RADIUS_KM / 111;
  const dLng = RADIUS_KM / (111 * Math.cos(rad(pin.lat)));
  const { rows } = await db.query(
    `select osm_id, name, kind, category, lat, lng from places
      where lat between $1 and $2 and lng between $3 and $4`,
    [pin.lat - dLat, pin.lat + dLat, pin.lng - dLng, pin.lng + dLng]
  );
  return rows
    .map((r) => ({ ...r, km: kmBetween(pin, r) }))
    .filter((r) => r.km <= RADIUS_KM)
    .sort((a, b) => a.km - b.km);
}

places.get("/api/listings/:id/nearby", async (c) => {
  try {
    const { no, pin } = await pinOf(c);
    if (no) return no;
    const shown = [];
    const more = {}; // categories with more than PER_CATEGORY places
    const seen = {};
    for (const r of await around(pin)) {
      seen[r.category] = (seen[r.category] ?? 0) + 1;
      if (seen[r.category] > PER_CATEGORY) {
        more[r.category] = true;
        continue;
      }
      shown.push({
        id: r.osm_id,
        name: r.name,
        kind: r.kind,
        category: r.category,
        location: { lat: r.lat, lng: r.lng },
        meters: Math.round(r.km * 1000), // straight line
      });
    }
    return c.json({ places: shown, more: Object.keys(more) });
  } catch {
    return oops(c);
  }
});

// The router allows one request a second, from all of DormNamo together. Each call waits for the
// one before it, plus a second.
let queue = Promise.resolve();
function politely(ask) {
  const turn = queue.then(ask);
  queue = turn.catch(() => {}).then(() => new Promise((ok) => setTimeout(ok, 1000)));
  return turn;
}

// Ask FOSSGIS for the walk. Returns { meters, seconds, line } or null when there is no route.
async function walk(from, to) {
  const url = `${ROUTER}/${from.lng},${from.lat};${to.lng},${to.lat}?overview=full&geometries=geojson`;
  const res = await fetch(url, {
    // FOSSGIS asks for a User-Agent that says who is asking
    headers: { "User-Agent": "DormNamo/1.0 (student housing site, Iligan City)" },
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error("router " + res.status);
  const body = await res.json();
  const route = body.routes?.[0];
  if (body.code !== "Ok" || !route) return null;
  return {
    meters: Math.round(route.distance),
    seconds: Math.round(route.duration),
    line: route.geometry.coordinates.map(([lng, lat]) => [lat, lng]), // GeoJSON is lng first
  };
}

places.get("/api/listings/:id/route/:placeId{.+}", async (c) => {
  try {
    const { no, id, pin } = await pinOf(c);
    if (no) return no;
    const placeId = c.req.param("placeId");
    const found = await db.query("select osm_id, lat, lng from places where osm_id = $1", [placeId]);
    const place = found.rows[0];
    // only the places this listing's map shows: the router is shared, not ours to spend freely
    if (!place || kmBetween(pin, place) > RADIUS_KM) return c.json({ error: "Not a place near this listing." }, 404);

    const saved = await db.query("select from_lat, from_lng, meters, seconds, line from routes where listing_id = $1 and place_id = $2", [id, placeId]);
    const old = saved.rows[0];
    // still from the same pin: the saved route is right
    if (old && old.from_lat === pin.lat && old.from_lng === pin.lng) {
      return c.json({ meters: old.meters, seconds: old.seconds, line: old.line });
    }

    let route;
    try {
      route = await politely(() => walk(pin, place));
    } catch {
      return c.json({ error: "The route service is not answering. Try again in a minute." }, 503);
    }
    if (!route) return c.json({ error: "No walking route was found." }, 404);
    await db.query(
      `insert into routes (listing_id, place_id, from_lat, from_lng, meters, seconds, line)
            values ($1, $2, $3, $4, $5, $6, $7)
       on conflict (listing_id, place_id) do update set from_lat = $3, from_lng = $4, meters = $5,
              seconds = $6, line = $7, created_at = now()`,
      [id, placeId, pin.lat, pin.lng, route.meters, route.seconds, JSON.stringify(route.line)]
    );
    return c.json(route);
  } catch {
    return oops(c);
  }
});
