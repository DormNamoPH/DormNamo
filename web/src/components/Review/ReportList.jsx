import { useState } from "react";
import { REASON } from "../../lib/reports.js";
import { roomHref } from "../../hooks/useRoute.js";

// The admin's open reports, inside the Review dialog. A listing report can end in a takedown
// (back to its owner as a draft, with a reason); any report can be closed. A reported chat shows
// its last messages here, which is the only way an admin ever reads a chat.
// `reports` is useReports(); `onTakenDown` refreshes the public grid.

const ROLE = { owner: "Landowner", student: "Student" };
const when = new Intl.DateTimeFormat("en-PH", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

export default function ReportList({ reports, onTakenDown, onError }) {
  const [downId, setDownId] = useState(null); // the report whose "take down" box is open
  const [why, setWhy] = useState("");

  async function decide(r, action) {
    onError("");
    if (action === "takedown" && why.trim().length < 3) {
      onError("Say why it is coming down. Its owner reads this.");
      return;
    }
    try {
      await reports.resolve(r, action, action === "takedown" ? why.trim() : undefined);
      setDownId(null);
      setWhy("");
      if (action === "takedown") onTakenDown();
    } catch (err) {
      onError(err.message);
    }
  }

  if (!reports.ready) return <p className="rev-empty">Loading…</p>;
  if (reports.rows.length === 0) return <p className="rev-empty">No open reports. Nothing to look at.</p>;

  return (
    <ul className="rev-list">
      {reports.rows.map((r) => {
        const busy = reports.busyId === r.id;
        return (
          <li key={r.id}>
            <div className="rev-head">
              <h3>{REASON[r.reason] ?? r.reason}</h3>
              <span className="rev-id">#{r.id}</span>
            </div>
            <p className="rev-meta">
              {r.listing ? (
                <>
                  Listing:{" "}
                  <a href={roomHref({ id: r.listing.id, n: r.listing.name })} target="_blank" rel="noreferrer">
                    {r.listing.name}
                  </a>
                  {r.listing.status !== "published" && ` (${r.listing.status} now)`}
                </>
              ) : (
                `Conversation about ${r.chat.listing.name}`
              )}
            </p>
            <p className="rev-meta">
              Reported by {r.reporter.name} · {when.format(new Date(r.at))}
            </p>
            {r.note && <p className="rev-desc">“{r.note}”</p>}

            {r.chat && (
              <>
                <p className="rev-meta">
                  Between {r.chat.members.map((m) => `${m.name} (${ROLE[m.role] ?? m.role})`).join(" and ")}
                </p>
                {/* the reported chat, last messages only. tabIndex so a keyboard can scroll it */}
                <ol className="rev-chat" tabIndex={0} aria-label="The reported conversation">
                  {r.chat.messages.map((m) => (
                    <li key={m.id}>
                      <b>{m.sender ?? "DormNamo"}</b>
                      <small>
                        {" "}
                        {ROLE[m.role] ?? ""} · {when.format(new Date(m.at))}
                      </small>
                      <p>{m.kind === "interest" ? `[Interested in the place] ${m.body}` : m.body}</p>
                    </li>
                  ))}
                </ol>
              </>
            )}

            {downId === r.id ? (
              <div className="rev-back">
                <label className="rev-back-l" htmlFor={`repWhy${r.id}`}>
                  {r.listing.hasOwner
                    ? "Why is it coming down? The owner sees this."
                    : "Why is it coming down? Kept with the listing."}
                </label>
                <textarea
                  id={`repWhy${r.id}`}
                  rows={3}
                  maxLength={300}
                  value={why}
                  onChange={(e) => setWhy(e.target.value)}
                  placeholder="e.g. Students report the room is already taken. Update it when it is free again."
                />
                <div className="rev-actions">
                  <button type="button" className="rev-send" disabled={busy} onClick={() => decide(r, "takedown")}>
                    {busy ? "Taking down…" : "Take it down"}
                  </button>
                  <button
                    type="button"
                    className="rev-cancel"
                    onClick={() => {
                      setDownId(null);
                      setWhy("");
                      onError("");
                    }}
                  >
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <div className="rev-actions">
                {r.listing?.status === "published" && (
                  <button
                    type="button"
                    className="rev-send"
                    onClick={() => {
                      setDownId(r.id);
                      setWhy("");
                      onError("");
                    }}
                  >
                    Take it down…
                  </button>
                )}
                <button type="button" className="rev-cancel" disabled={busy} onClick={() => decide(r, "close")}>
                  {busy ? "Closing…" : r.listing ? "Close, nothing to do" : "Close report"}
                  <span className="visually-hidden">{` #${r.id}`}</span>
                </button>
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
