import { useEffect, useState } from "react";
import { removePhoto, uploadPhoto } from "../lib/upload.js";

// The signed-in owner's own places, including the ones still waiting to be checked.
// Contract: docs/api.md, GET /api/listings/mine, POST /api/listings, PATCH /api/listings/:id,
// POST /api/listings/:id/submit and DELETE /api/listings/:id.
export function useMyListings(user) {
  const userId = user?.id ?? null;
  // whose rows these are is kept with them, so a new sign-in never shows the last person's
  // listings for a moment while the new ones load
  const [loaded, setLoaded] = useState({ userId: null, rows: [] });

  const mine = loaded.userId === userId;
  const rows = mine ? loaded.rows : [];
  const ready = mine || !userId; // a guest has nothing to wait for

  useEffect(() => {
    if (!userId) return;
    let active = true;
    fetch("/api/listings/mine")
      .then((res) => (res.ok ? res.json() : []))
      .catch(() => []) // server down: show nothing rather than a broken page
      .then((data) => {
        if (!active) return; // signed out again before the answer came back
        setLoaded({ userId, rows: Array.isArray(data) ? data : [] });
      });
    return () => {
      active = false;
    };
  }, [userId]);

  // `draft` keeps it private to the owner; otherwise it goes straight to be checked.
  async function add(listing, draft = false) {
    const res = await fetch("/api/listings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...listing, draft }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || "Could not save the listing. Try again.");
    setLoaded((l) => ({ userId, rows: [data, ...(l.userId === userId ? l.rows : [])] })); // newest first
    return data;
  }

  // one listing changed: swap it in and leave the rest alone
  const replace = (id, change) =>
    setLoaded((l) => ({
      userId,
      rows: l.rows.map((r) => (r.id === id ? { ...r, ...change(r) } : r)),
    }));

  // Change a place. The server puts an owner's edit back to "pending" and answers with the
  // listing as it now is, status included, so that answer replaces the row whole.
  async function save(id, change) {
    const res = await fetch(`/api/listings/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(change),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || "Could not save the changes. Try again.");
    replace(id, () => data);
    return data;
  }

  // Send a draft to be checked.
  async function submit(id) {
    const res = await fetch(`/api/listings/${id}/submit`, { method: "POST" });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || "Could not send it to be checked. Try again.");
    replace(id, () => data);
    return data;
  }

  // Delete a place for good, with its photos and chats (the page asks first)
  async function remove(id) {
    const res = await fetch(`/api/listings/${id}`, { method: "DELETE" });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || "Could not delete it. Try again.");
    setLoaded((l) => ({ userId, rows: l.rows.filter((r) => r.id !== id) }));
  }

  async function addPhoto(listingId, file) {
    const photo = await uploadPhoto(listingId, file);
    replace(listingId, (r) => ({ photos: [...(r.photos ?? []), photo] }));
    return photo;
  }

  async function dropPhoto(listingId, photoId) {
    await removePhoto(listingId, photoId);
    replace(listingId, (r) => ({ photos: (r.photos ?? []).filter((p) => p.id !== photoId) }));
  }

  return { rows, ready, add, save, submit, remove, addPhoto, dropPhoto };
}
