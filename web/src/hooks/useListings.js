import { useEffect, useState } from "react";
import { HOUSES } from "../data/houses.js";

// Switched off for now: the database does not have every field the cards read yet (rating count,
// contact, amenities, school, description, map link: migrations 002 and 003). Set this to true once
// they exist. With it off, the page uses HOUSES straight away and never calls the server.
const USE_API = false;

const TIMEOUT_MS = 2000; // after this the page gives up on the API and keeps HOUSES

// Converts one row from GET /api/listings to the short keys the components read (see houses.js).
// pg returns numeric columns as strings ("0.40"), hence Number().
function fromApi(row) {
  return {
    id: row.id,
    n: row.name,
    a: row.area ?? "",
    t: row.type,
    s: row.school ?? "MSU-IIT",
    d: Number(row.distance_km),
    p: row.rent, // null stays null: never invent rent
    r: row.rating == null ? null : Number(row.rating),
    rc: row.rating_count ?? 0,
    am: row.amenities ?? [],
    ds: row.description ?? "",
    c: row.contact ?? "",
    map: row.maps_url ?? "",
  };
}

// The listings to show. Starts with HOUSES, so the page is never empty, and swaps in the API's
// rows only if they arrive in time. Any failure keeps HOUSES.
export function useListings() {
  const [listings, setListings] = useState(HOUSES);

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
      .finally(() => clearTimeout(timer));

    // runs if the component goes away before the answer comes back
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, []);

  return listings;
}
