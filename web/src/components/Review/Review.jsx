import { useEffect, useRef, useState } from "react";
import Icon from "../Icon/Icon.jsx";
import { formatPeso } from "../../lib/format.js";
import ReportList from "./ReportList.jsx";
import SuspendedList from "./SuspendedList.jsx";
import Skeleton from "../Skeleton/Skeleton.jsx";
import "./Review.css";

// The admin's desk, three tabs. "Waiting": places owners have added, waiting to be checked.
// Approving one makes it public, so read it before pressing the button. Sending one back
// returns it to its owner as a draft, with a reason they will read. "Reports": what students
// and owners have flagged (ReportList.jsx). "Suspended": accounts an admin has suspended, to lift
// a mistake (SuspendedList.jsx). `onPublished` refreshes the public grid after anything goes live
// or comes down.
export default function Review({ open, onClose, review, reports, onPublished }) {
  const dialogRef = useRef(null);
  const [tab, setTab] = useState("queue");
  const [error, setError] = useState("");
  const [backId, setBackId] = useState(null); // the listing whose "send back" box is open
  const [reason, setReason] = useState("");

  useEffect(() => {
    const dialog = dialogRef.current;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  function handleClose() {
    setError("");
    setBackId(null);
    setReason("");
    onClose();
  }

  async function sendBack(id) {
    setError("");
    if (reason.trim().length < 3) {
      setError("Write a short reason first. The owner reads it to know what to fix.");
      return;
    }
    try {
      await review.sendBack(id, reason.trim());
      setBackId(null);
      setReason("");
    } catch (err) {
      setError(err.message);
    }
  }

  async function approve(id) {
    setError("");
    try {
      await review.publish(id);
      onPublished(); // the public grid fetches again, so the place shows up at once
    } catch (err) {
      setError(err.message);
    }
  }

  const onBackdrop = (e) => e.target === dialogRef.current && dialogRef.current.close();

  return (
    <dialog className="rev" ref={dialogRef} aria-labelledby="revTitle" onClose={handleClose} onClick={onBackdrop}>
      <button className="dlg-x" type="button" aria-label="Close" onClick={() => dialogRef.current.close()}>
        <Icon name="close" />
      </button>

      <div className="rev-body">
        <div className="rev-tabs" role="tablist" aria-label="Admin">
          {[
            ["queue", "Waiting", review.rows.length],
            ["reports", "Reports", reports.rows.length],
            ["suspended", "Suspended", reports.suspended.length],
          ].map(([k, label, n]) => (
            <button
              key={k}
              type="button"
              role="tab"
              aria-selected={tab === k}
              onClick={() => {
                setTab(k);
                setError("");
              }}
            >
              {label} <span>{n}</span>
            </button>
          ))}
        </div>

        <h2 id="revTitle">{{ queue: "Waiting to be checked", reports: "Reports", suspended: "Suspended accounts" }[tab]}</h2>
        <p className="rev-note">
          {
            {
              queue: "Read each one before approving it. Approving puts it on the site for students straight away.",
              reports: "Flagged by students and owners, oldest first. A decision covers every report on the same listing, chat or review.",
              suspended: "They cannot sign in, and their listings are off the site. Lifting it brings everything back as it was.",
            }[tab]
          }
        </p>

        <p className="rev-error" role="alert">
          {error}
        </p>

        {tab === "reports" && <ReportList reports={reports} onTakenDown={onPublished} onError={setError} />}
        {tab === "suspended" && <SuspendedList reports={reports} onLifted={onPublished} onError={setError} />}

        {tab === "queue" && !review.ready && <Skeleton kind="cards" rows={3} label="Loading the queue" />}

        {tab === "queue" && review.ready && review.rows.length === 0 && (
          <p className="rev-empty">Nothing is waiting. The queue is empty.</p>
        )}

        {tab === "queue" && review.rows.length > 0 && (
          <ul className="rev-list">
            {review.rows.map((r) => (
              <li key={r.id}>
                <div className="rev-head">
                  <h3>{r.name}</h3>
                  <span className="rev-id">#{r.id}</span>
                </div>
                <p className="rev-meta">
                  {[r.type, r.area, r.school && `near ${r.school}`].filter(Boolean).join(" · ")}
                </p>
                <p className="rev-rent">{r.rent == null ? "Rate on request" : `${formatPeso(r.rent)}/month`}</p>
                {r.contact && <p className="rev-meta">{r.contact}</p>}
                {r.description && <p className="rev-desc">{r.description}</p>}
                {/* the photos are part of what is being approved, so they are shown here */}
                {r.photos?.length > 0 && (
                  <ul className="rev-shots">
                    {r.photos.map((p) => (
                      <li key={p.id}>
                        <img src={p.url} alt="" width={p.width} height={p.height} loading="lazy" />
                      </li>
                    ))}
                  </ul>
                )}
                {r.mapsUrl && (
                  // rel="noreferrer" because the link comes from an owner, not from us
                  <p className="rev-meta">
                    <a href={r.mapsUrl} target="_blank" rel="noreferrer">
                      Open in Google Maps
                    </a>
                  </p>
                )}
                {backId === r.id ? (
                  <div className="rev-back">
                    <label className="rev-back-l" htmlFor={`revWhy${r.id}`}>
                      Why is it going back? The owner sees this.
                    </label>
                    <textarea
                      id={`revWhy${r.id}`}
                      rows={3}
                      maxLength={300}
                      value={reason}
                      onChange={(e) => setReason(e.target.value)}
                      placeholder="e.g. The photos are of a different building. Please add photos of the rooms."
                    />
                    <div className="rev-actions">
                      <button type="button" className="rev-send" disabled={review.busyId === r.id} onClick={() => sendBack(r.id)}>
                        {review.busyId === r.id ? "Sending…" : "Send back to owner"}
                      </button>
                      <button
                        type="button"
                        className="rev-cancel"
                        onClick={() => {
                          setBackId(null);
                          setReason("");
                          setError("");
                        }}
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="rev-actions">
                    <button
                      type="button"
                      className="rev-go"
                      disabled={review.busyId === r.id}
                      onClick={() => approve(r.id)}
                    >
                      {review.busyId === r.id ? "Publishing…" : "Approve and publish"}
                    </button>
                    <button
                      type="button"
                      className="rev-cancel"
                      onClick={() => {
                        setBackId(r.id);
                        setReason("");
                        setError("");
                      }}
                    >
                      Send back
                      <span className="visually-hidden">{`: ${r.name}`}</span>
                    </button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </dialog>
  );
}
