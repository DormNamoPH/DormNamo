import { useEffect, useState } from "react";

// Reports: sending one (anyone signed in), and the admin's list of open ones.
// Contract: docs/api.md, "Reports".

// Report a listing ("listing") or a chat you are in ("thread"). Throws with the server's words.
export async function sendReport(kind, id, reason, note) {
  const res = await fetch(`/api/${kind === "thread" ? "threads" : "listings"}/${id}/report`, {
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
  const [loaded, setLoaded] = useState({ userId: null, rows: [] });
  const [busyId, setBusyId] = useState(null);

  const theirs = loaded.userId === userId;
  const rows = theirs ? loaded.rows : [];
  const ready = theirs || !userId;

  useEffect(() => {
    if (!userId || !active) return;
    let live = true;
    fetch("/api/reports")
      .then((res) => (res.ok ? res.json() : []))
      .catch(() => []) // server down: an empty list beats a broken panel
      .then((data) => {
        if (live) setLoaded({ userId, rows: Array.isArray(data) ? data : [] });
      });
    return () => {
      live = false;
    };
  }, [userId, active]);

  // Decide one. The server closes every open report on the same listing or chat, so they all
  // leave the list together.
  async function resolve(report, action, note) {
    setBusyId(report.id);
    try {
      const res = await fetch(`/api/reports/${report.id}/resolve`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, note: note || undefined }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Could not save that. Try again.");
      const same = (r) =>
        report.listing ? r.listing?.id === report.listing.id : r.chat?.id === report.chat.id;
      setLoaded((l) => ({ userId, rows: l.rows.filter((r) => !same(r)) }));
      return data;
    } finally {
      setBusyId(null);
    }
  }

  return { rows, ready, busyId, resolve };
}
