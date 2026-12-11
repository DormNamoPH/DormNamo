import { useState } from "react";
import { REASON } from "../../lib/reports.js";
import { roomHref } from "../../hooks/useRoute.js";
import Skeleton from "../Skeleton/Skeleton.jsx";

// The admin's open reports, inside the Review dialog. A listing report can end in a takedown
// (back to its owner as a draft, with a reason), a review report too (hidden from everyone but
// its author, who sees the reason); a report can end with someone suspended (the listing's
// owner, the review's author, or a person in the chat); any report can be closed. A reported chat shows
// its last messages here, which is the only way an admin ever reads a chat.
// `reports` is useReports(); `onTakenDown` refreshes the public grid.

const ROLE = { owner: "Landowner", student: "Student" };
// Who a report could suspend: the listing's owner, or the people in the chat. Never an admin, and
// nobody already suspended.
function suspendable(r) {
  const list = r.listing
    ? r.listing.owner
      ? [{ ...r.listing.owner, role: "owner" }]
      : []
    : r.review
      ? [{ ...r.review.author, role: "student" }]
      : r.chat.members;
  return list.filter((p) => !p.isAdmin && !p.suspended);
}

const when = new Intl.DateTimeFormat("en-PH", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

export default function ReportList({ reports, onTakenDown, onError }) {
  const [downId, setDownId] = useState(null); // the report whose "take down" box is open
  const [why, setWhy] = useState("");
  const [suspendId, setSuspendId] = useState(null); // the report whose "suspend" box is open
  const [who, setWho] = useState(""); // the account id picked to suspend

  function closeBoxes() {
    setDownId(null);
    setSuspendId(null);
    setWhy("");
    setWho("");
    onError("");
  }

  async function decide(r, action) {
    onError("");
    if (action === "takedown" && why.trim().length < 3) {
      onError(r.review ? "Say why it is coming down. Its author reads this." : "Say why it is coming down. Its owner reads this.");
      return;
    }
    if (action === "suspend" && !who) {
      onError("Choose who to suspend.");
      return;
    }
    if (action === "suspend" && why.trim().length < 3) {
      onError("Say why. The person reads this when they try to sign in.");
      return;
    }
    try {
      const note = action === "close" ? undefined : why.trim();
      await reports.resolve(r, action, note, action === "suspend" ? who : undefined);
      closeBoxes();
      // a takedown or a suspended owner changes what the public grid shows
      if (action !== "close") onTakenDown();
    } catch (err) {
      onError(err.message);
    }
  }

  if (!reports.ready) return <Skeleton kind="cards" rows={3} label="Loading reports" />;
  if (reports.rows.length === 0) return <p className="rev-empty">No open reports. Nothing to look at.</p>;

  return (
    <ul className="rev-list">
      {reports.rows.map((r) => {
        const busy = reports.busyId === r.id;
        const people = suspendable(r);
        const picked = people.find((p) => p.id === who);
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
              ) : r.review ? (
                <>
                  Review of{" "}
                  <a href={roomHref({ id: r.review.listing.id, n: r.review.listing.name })} target="_blank" rel="noreferrer">
                    {r.review.listing.name}
                  </a>{" "}
                  by {r.review.author.name}
                  {r.review.author.suspended && " (suspended)"}
                </>
              ) : (
                `Conversation about ${r.chat.listing.name}`
              )}
            </p>
            <p className="rev-meta">
              Reported by {r.reporter.name} · {when.format(new Date(r.at))}
            </p>
            {r.note && <p className="rev-desc">“{r.note}”</p>}

            {r.review && (
              <blockquote className="rev-quote">
                <p>
                  <b>{r.review.overall} of 5 stars.</b> {r.review.body}
                </p>
                {r.review.reply && <p className="rev-meta">Landowner's reply: {r.review.reply}</p>}
              </blockquote>
            )}

            {r.chat && (
              <>
                <p className="rev-meta">
                  Between{" "}
                  {r.chat.members
                    .map((m) => `${m.name} (${ROLE[m.role] ?? m.role}${m.suspended ? ", suspended" : ""})`)
                    .join(" and ")}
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
                      {m.kind === "photo" ? (
                        m.photo?.url ? (
                          <a className="rev-photo" href={m.photo.full} target="_blank" rel="noreferrer">
                            <img src={m.photo.url} width={m.photo.width} height={m.photo.height} alt={`Photo from ${m.sender ?? "someone"}`} loading="lazy" />
                          </a>
                        ) : (
                          <p>[Photo, unavailable]</p>
                        )
                      ) : (
                        <p>{m.kind === "interest" ? `[Interested in the place] ${m.body}` : m.body}</p>
                      )}
                    </li>
                  ))}
                </ol>
              </>
            )}

            {suspendId === r.id ? (
              <div className="rev-back">
                {/* one candidate: name them; several: the admin picks, nothing is pre-picked */}
                {people.length === 1 ? (
                  <p className="rev-back-l">
                    Suspend {people[0].name} ({ROLE[people[0].role] ?? people[0].role})
                  </p>
                ) : (
                  <fieldset className="rev-who">
                    <legend className="rev-back-l">Who should be suspended?</legend>
                    {people.map((p) => (
                      <label key={p.id}>
                        <input type="radio" name={`repWho${r.id}`} value={p.id} checked={who === p.id} onChange={() => setWho(p.id)} />
                        {p.name} ({ROLE[p.role] ?? p.role})
                      </label>
                    ))}
                  </fieldset>
                )}
                <label className="rev-back-l" htmlFor={`repWhy${r.id}`}>
                  Why? They read this when they try to sign in.
                </label>
                <textarea
                  id={`repWhy${r.id}`}
                  rows={3}
                  maxLength={300}
                  value={why}
                  onChange={(e) => setWhy(e.target.value)}
                  placeholder="e.g. Repeated harassment of students in messages."
                />
                <p className="rev-meta">
                  They are signed out at once and cannot sign in. Their listings leave the site and direct chats with them
                  close. Nothing is deleted: lift it under Suspended and everything comes back.
                </p>
                <div className="rev-actions">
                  <button type="button" className="rev-send rev-danger" disabled={busy || !picked} onClick={() => decide(r, "suspend")}>
                    {busy ? "Suspending…" : picked ? `Suspend ${picked.name}` : "Suspend"}
                  </button>
                  <button type="button" className="rev-cancel" onClick={closeBoxes}>
                    Cancel
                  </button>
                </div>
              </div>
            ) : downId === r.id ? (
              <div className="rev-back">
                <label className="rev-back-l" htmlFor={`repWhy${r.id}`}>
                  {r.review
                    ? "Why is it coming down? Its author sees this; nobody else sees the review."
                    : r.listing.hasOwner
                      ? "Why is it coming down? The owner sees this."
                      : "Why is it coming down? Kept with the listing."}
                </label>
                <textarea
                  id={`repWhy${r.id}`}
                  rows={3}
                  maxLength={300}
                  value={why}
                  onChange={(e) => setWhy(e.target.value)}
                  placeholder={
                    r.review
                      ? "e.g. Names another tenant. Write about the place, not people."
                      : "e.g. Students report the room is already taken. Update it when it is free again."
                  }
                />
                <div className="rev-actions">
                  <button type="button" className="rev-send" disabled={busy} onClick={() => decide(r, "takedown")}>
                    {busy ? "Taking down…" : "Take it down"}
                  </button>
                  <button
                    type="button"
                    className="rev-cancel"
                    onClick={closeBoxes}
                  >
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <div className="rev-actions">
                {(r.listing?.status === "published" || r.review) && (
                  <button
                    type="button"
                    className="rev-send"
                    onClick={() => {
                      closeBoxes();
                      setDownId(r.id);
                    }}
                  >
                    Take it down…
                  </button>
                )}
                {people.length > 0 && (
                  <button
                    type="button"
                    className="rev-cancel"
                    onClick={() => {
                      closeBoxes();
                      setSuspendId(r.id);
                      setWho(people.length === 1 ? people[0].id : ""); // one candidate needs no pick
                    }}
                  >
                    Suspend…
                    <span className="visually-hidden">{` (report #${r.id})`}</span>
                  </button>
                )}
                <button type="button" className="rev-cancel" disabled={busy} onClick={() => decide(r, "close")}>
                  {busy ? "Closing…" : r.listing || r.review ? "Close, nothing to do" : "Close report"}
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
