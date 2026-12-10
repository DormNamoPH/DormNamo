import { useEffect, useState } from "react";
import { HOUSES } from "../data/houses.js";

// On: the page asks the server for listings (migrations 002 and 003 put every card field in the
// database). Set to false to use HOUSES only and never call the server.
const USE_API = true;

const TIMEOUT_MS = 2000; // after this the page gives up on the API and keeps HOUSES

// Converts one item from GET /api/listings (shape in docs/api.md) to the short keys the
// components read (see houses.js). The server already sends camelCase keys and real numbers.
function fromApi(row) {
  return {
    id: row.id,
    n: row.name,
    a: row.area ?? "",
    t: row.type,
    s: row.school ?? "MSU-IIT",
    d: row.distanceKm,
    p: row.rent, // null stays null: never invent rent
    r: row.rating,
    rc: row.ratingCount ?? 0,
    am: row.amenities ?? [],
    ds: row.description ?? "",
    c: row.contact ?? "",
    map: row.mapsUrl ?? "",
    pin: row.location ?? null, // { lat, lng } on the map, or null until someone places it
    ph: row.photos ?? [], // the owner's own photos; empty means the stock area photo is used
    cm: row.canMessage ?? false, // a landowner on DormNamo answers messages about it
    sv: row.savedCount ?? 0, // students who saved it (popularity, never quality)
    tr: row.tenantRating ?? null, // { avg, count } from verified tenants, kept apart from Google's
    ow: row.owner ?? null, // { name, image } of the landowner who listed it; null for imported places
  };
}

// The listings to show. Starts with HOUSES, so the page is never empty, and swaps in the API's
// rows only if they arrive in time. Any failure keeps HOUSES.
// `reload` fetches again: an admin approving a place needs it to appear without a refresh.
export function useListings() {
  const [listings, setListings] = useState(HOUSES);
  // false until the API has answered (or failed): a room page must not say "not here" too soon
  const [ready, setReady] = useState(!USE_API);
  // a counter, not a boolean: every bump is a new value, so the effect runs each time
  const [attempt, setAttempt] = useState(0);
  const reload = () => setAttempt((n) => n + 1);

  useEffect(() => {
    if (!USE_API) return;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

    fetch("/api/listings", { signal: controller.signal })
      .then((res) => {
        if (!res.ok) throw new Error("HTTP " + res.status);
        return res.json();
      })
      .then((rows) => {
        if (rows.length) setListings(rows.map(fromApi));
      })
      .catch(() => {}) // slow, down or bad data: keep HOUSES
      .finally(() => {
        clearTimeout(timer);
        setReady(true);
      });

    // runs if the component goes away before the answer comes back
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [attempt]);

  return { listings, ready, reload };
}
