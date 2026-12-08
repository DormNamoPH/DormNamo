import { useEffect, useState } from "react";

// Reports: sending one (anyone signed in), and the admin's list of open ones.
// Contract: docs/api.md, "Reports".

// Report a listing ("listing") or a chat you are in ("thread"). Throws with the server's words.
export async function sendReport(kind, id, reason, note) {
  const path = { thread: "threads", listing: "listings", review: "reviews" }[kind];
  const res = await fetch(`/api/${path}/${id}/report`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ reason, note: note.trim() || undefined }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Could not send the report. Try again.");
  return data;
}

// The admin's open reports. Fetched each time the admin opens the panel (`active`), so a report
// made a minute ago is there without reloading the page.
export function useReports(user, active) {
  const isAdmin = user?.role === "admin";
  const userId = isAdmin ? user.id : null;
  // kept with the admin they were fetched for, as in useReview
  const [loaded, setLoaded] = useState({ userId: null, rows: [], suspended: [] });
  const [busyId, setBusyId] = useState(null);

  const theirs = loaded.userId === userId;
  const rows = theirs ? loaded.rows : [];
  const suspended = theirs ? loaded.suspended : []; // accounts suspended now (GET /api/suspensions)
  const ready = theirs || !userId;

  useEffect(() => {
    if (!userId || !active) return;
    let live = true;
    const list = (url) =>
      fetch(url)
        .then((res) => (res.ok ? res.json() : []))
        .catch(() => []) // server down: an empty list beats a broken panel
        .then((data) => (Array.isArray(data) ? data : []));
    Promise.all([list("/api/reports"), list("/api/suspensions")]).then(([rows, suspended]) => {
      if (live) setLoaded({ userId, rows, suspended });
    });
    return () => {
      live = false;
    };
  }, [userId, active]);

  // Decide one. The server closes every open report on the same listing, chat or review, so they all
  // leave the list together.
  // `userId` is who to suspend, for action "suspend".
  async function resolve(report, action, note, userId) {
    setBusyId(report.id);
    try {
      const res = await fetch(`/api/reports/${report.id}/resolve`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, note: note || undefined, userId }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Could not save that. Try again.");
      const same = (r) =>
        report.listing
          ? r.listing?.id === report.listing.id
          : report.review
            ? r.review?.id === report.review.id
            : r.chat?.id === report.chat.id;
      setLoaded((l) => ({ ...l, rows: l.rows.filter((r) => !same(r)) }));
      // A suspension changes other reports too (the same person can no longer be suspended there),
      // and it belongs in the Suspended tab: fetch both again rather than guess.
      if (action === "suspend") {
        const get = (url) => fetch(url).then((res) => (res.ok ? res.json() : null)).catch(() => null);
        const [rows, suspended] = await Promise.all([get("/api/reports"), get("/api/suspensions")]);
        setLoaded((l) => ({
          ...l,
          ...(Array.isArray(rows) && { rows }),
          ...(Array.isArray(suspended) && { suspended }),
        }));
      }
      return data;
    } finally {
      setBusyId(null);
    }
  }

  // Lift a suspension: the person can sign in again and their listings come back.
  async function lift(person) {
    setBusyId(person.id);
    try {
      const res = await fetch(`/api/suspensions/${encodeURIComponent(person.id)}/lift`, { method: "POST" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Could not lift it. Try again.");
      setLoaded((l) => ({ ...l, suspended: l.suspended.filter((p) => p.id !== person.id) }));
    } finally {
      setBusyId(null);
    }
  }

  return { rows, ready, busyId, resolve, suspended, lift };
}
