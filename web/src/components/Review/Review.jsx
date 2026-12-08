import { useEffect, useRef, useState } from "react";
import Icon from "../Icon/Icon.jsx";
import { formatPeso } from "../../lib/format.js";
import "./Review.css";

// The admin's queue: places owners have added, waiting to be checked.
// Approving one makes it public, so read it before pressing the button.
export default function Review({ open, onClose, review, onPublished }) {
  const dialogRef = useRef(null);
  const [error, setError] = useState("");

  useEffect(() => {
    const dialog = dialogRef.current;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  function handleClose() {
    setError("");
    onClose();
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
        <h2 id="revTitle">Waiting to be checked</h2>
        <p className="rev-note">
          Read each one before approving it. Approving puts it on the site for students straight away.
        </p>

        <p className="rev-error" role="alert">
          {error}
        </p>

        {!review.ready && <p className="rev-empty">Loading…</p>}

        {review.ready && review.rows.length === 0 && (
          <p className="rev-empty">Nothing is waiting. The queue is empty.</p>
        )}

        {review.rows.length > 0 && (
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
                <button
                  type="button"
                  className="rev-go"
                  disabled={review.busyId === r.id}
                  onClick={() => approve(r.id)}
                >
                  {review.busyId === r.id ? "Publishing…" : "Approve and publish"}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </dialog>
  );
}
