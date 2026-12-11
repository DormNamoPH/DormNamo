import { useEffect, useMemo, useRef, useState } from "react";
import Icon from "../Icon/Icon.jsx";
import { KINDS, MAX_BYTES } from "../../lib/upload.js";

const MAX_PHOTOS = 5; // the server allows 5 per listing

// Photos picked for a place that is not saved yet. They wait here as previews and are uploaded
// once the place exists (MyListings does that), because an upload is signed for one listing.
// Looks like PhotoStrip, so adding and editing feel the same.
export default function NewPhotos({ files, onChange }) {
  const fileRef = useRef(null);
  const [error, setError] = useState("");

  // A preview is a temporary link to the file in memory. Each set is let go when the files
  // change or the form closes, or the browser keeps every picked photo until the tab closes.
  const urls = useMemo(() => files.map((f) => URL.createObjectURL(f)), [files]);
  useEffect(() => () => urls.forEach((u) => URL.revokeObjectURL(u)), [urls]);

  // The same checks the upload makes, done now, so a wrong file is turned away at once
  // instead of after the place is saved.
  function pick(e) {
    const file = e.target.files?.[0];
    e.target.value = ""; // so choosing the same file twice still counts
    if (!file) return;
    if (!KINDS.includes(file.type)) return setError("Photos must be JPEG, PNG or WebP.");
    if (file.size > MAX_BYTES) return setError("That photo is too big. 10 MB is the most.");
    setError("");
    onChange([...files, file]);
  }

  const full = files.length >= MAX_PHOTOS;

  return (
    <div className="pstrip">
      <ul className="pstrip-row">
        {files.map((f, i) => (
          <li key={urls[i]}>
            <img src={urls[i]} alt="" />
            {i === 0 && <span className="pstrip-cover">Cover</span>}
            <button type="button" aria-label="Remove this photo" onClick={() => onChange(files.filter((_, j) => j !== i))}>
              <Icon name="close" />
            </button>
          </li>
        ))}
      </ul>

      <button type="button" className="pstrip-add" disabled={full} onClick={() => fileRef.current.click()}>
        <Icon name="plus" />
        {files.length === 0 ? "Add a photo" : `Add another (${files.length} of ${MAX_PHOTOS})`}
      </button>
      {full && <span className="pstrip-hint">That is the most. Remove one to add another.</span>}

      <input ref={fileRef} type="file" accept={KINDS.join(",")} className="visually-hidden" onChange={pick} />

      <p className="pstrip-error" role="alert">
        {error}
      </p>
    </div>
  );
}
