import { useEffect, useState } from "react";

// The places near one listing. Contract: docs/api.md, GET /api/listings/:id/nearby.
// Only asked for when the listing is pinned; a place with no pin has nothing to be near.
export function useNearby(id, pinned) {
  // whose places these are is kept with them, so opening another room never shows the last
  // room's places for a moment while the new ones load
  const [loaded, setLoaded] = useState({ id: null, places: [], more: [], failed: false });

  useEffect(() => {
    if (!pinned) return;
    let active = true;
    fetch(`/api/listings/${id}/nearby`)
      .then((res) => (res.ok ? res.json() : null))
      .catch(() => null) // server down: the map still shows the pin, just no places
      .then((data) => {
        if (!active) return;
        setLoaded({ id, places: data?.places ?? [], more: data?.more ?? [], failed: !data });
      });
    return () => {
      active = false;
    };
  }, [id, pinned]);

  const mine = loaded.id === id;
  return {
    ready: mine,
    places: mine ? loaded.places : [],
    more: mine ? loaded.more : [], // categories with more places than were sent ("20+")
    failed: mine && loaded.failed,
  };
}

// The walk from a listing to one place: { meters, seconds, line }. Throws with a sentence to show.
// The place id has a slash in it ("node/123"); the server's route expects it as it is.
export async function fetchRoute(listingId, placeId) {
  const res = await fetch(`/api/listings/${listingId}/route/${placeId}`);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Could not find a walking route.");
  return data;
}
