import { useEffect, useState } from "react";

// The admin's queue of listings waiting to be checked.
// Contract: docs/api.md, GET /api/listings/pending, POST /api/listings/:id/publish and
// POST /api/listings/:id/reject.
export function useReview(user) {
  const isAdmin = user?.role === "admin";
  // the rows are kept with the id of the admin they were fetched for, so signing in as
  // someone else never shows the last person's queue for a moment
  const [loaded, setLoaded] = useState({ userId: null, rows: [] });
  const [busyId, setBusyId] = useState(null); // the listing being published right now

  const userId = isAdmin ? user.id : null;
  const theirs = loaded.userId === userId;
  const rows = theirs ? loaded.rows : [];
  const ready = theirs || !userId;

  useEffect(() => {
    if (!userId) return;
    let active = true;
    fetch("/api/listings/pending")
      .then((res) => (res.ok ? res.json() : []))
      .catch(() => []) // server down: an empty queue beats a broken page
      .then((data) => {
        if (!active) return;
        setLoaded({ userId, rows: Array.isArray(data) ? data : [] });
      });
    return () => {
      active = false;
    };
  }, [userId]);

  async function publish(id) {
    setBusyId(id);
    try {
      const res = await fetch(`/api/listings/${id}/publish`, { method: "POST" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Could not publish it. Try again.");
      // it is live now, so it leaves the queue
      setLoaded((l) => ({ userId, rows: l.rows.filter((r) => r.id !== id) }));
      return data;
    } finally {
      setBusyId(null);
    }
  }

  // Send one back to its owner with a reason. It becomes their draft again, so it leaves the queue.
  async function sendBack(id, reason) {
    setBusyId(id);
    try {
      const res = await fetch(`/api/listings/${id}/reject`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Could not send it back. Try again.");
      setLoaded((l) => ({ userId, rows: l.rows.filter((r) => r.id !== id) }));
      return data;
    } finally {
      setBusyId(null);
    }
  }

  return { isAdmin, rows, ready, busyId, publish, sendBack };
}
