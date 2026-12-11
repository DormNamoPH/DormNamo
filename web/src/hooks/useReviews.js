import { useEffect, useState } from "react";

// The tenant reviews of one place, and what the signed-in person may do with them.
// Contract: docs/api.md, "Reviews". Fetched again after every change, since one review moves
// the averages too.
export function useReviews(listingId, user) {
  const key = `${listingId}:${user?.id ?? ""}`; // a new sign-in may now review, or reply
  const [loaded, setLoaded] = useState({ key: null, data: null });
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let live = true;
    fetch(`/api/listings/${listingId}/reviews`)
      .then((res) => (res.ok ? res.json() : null))
      .catch(() => null) // server down: the section says so instead of breaking the page
      .then((data) => live && setLoaded({ key, data }));
    return () => {
      live = false;
    };
  }, [key, listingId, tick]);

  const ready = loaded.key === key;

  async function send(method, url, body) {
    const res = await fetch(url, {
      method,
      headers: body ? { "Content-Type": "application/json" } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || "Could not save that. Try again.");
    setTick((n) => n + 1);
    return data;
  }

  return {
    ready,
    data: ready ? loaded.data : null,
    // write or change my review: { overall, water, noise, landlord, walk, body }
    save: (fields) => send("POST", `/api/listings/${listingId}/reviews`, fields),
    remove: (id) => send("DELETE", `/api/reviews/${id}`),
    reply: (id, reply) => send("PUT", `/api/reviews/${id}/reply`, { reply }),
    unreply: (id) => send("DELETE", `/api/reviews/${id}/reply`),
  };
}
