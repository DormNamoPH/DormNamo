import { useRef, useState } from "react";
import Icon from "../Icon/Icon.jsx";
import { KINDS } from "../../lib/upload.js";

const MAX_PHOTOS = 5; // the server says the same; this only keeps the button honest

// The photos of one listing, with a way to add and remove them.
// The first photo is the one students see on the card.
export default function PhotoStrip({ listing, mine }) {
  const photos = listing.photos ?? [];
  const fileRef = useRef(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function pick(e) {
    const file = e.target.files?.[0];
    e.target.value = ""; // so choosing the same file twice still counts
    if (!file) return;
    setBusy(true);
    setError("");
    try {
      await mine.addPhoto(listing.id, file);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function drop(photoId) {
    setError("");
    try {
      await mine.dropPhoto(listing.id, photoId);
    } catch (err) {
      setError(err.message);
    }
  }

  const full = photos.length >= MAX_PHOTOS;

  return (
    <div className="pstrip">
      <ul className="pstrip-row">
        {photos.map((p, i) => (
          <li key={p.id}>
            <img src={p.url} alt="" width={p.width} height={p.height} loading="lazy" />
            {i === 0 && <span className="pstrip-cover">Cover</span>}
            <button type="button" aria-label="Remove this photo" onClick={() => drop(p.id)}>
              <Icon name="close" />
            </button>
          </li>
        ))}
      </ul>

      <button type="button" className="pstrip-add" disabled={busy || full} onClick={() => fileRef.current.click()}>
        <Icon name="plus" />
        {busy ? "Uploading…" : photos.length === 0 ? "Add a photo" : `Add another (${photos.length} of ${MAX_PHOTOS})`}
      </button>
      {full && <span className="pstrip-hint">That is the most. Remove one to add another.</span>}

      {/* the real file box stays hidden: the button above opens it, so it can be styled */}
      <input ref={fileRef} type="file" accept={KINDS.join(",")} className="visually-hidden" onChange={pick} />

      <p className="pstrip-error" role="alert">
        {error}
      </p>
    </div>
  );
}
