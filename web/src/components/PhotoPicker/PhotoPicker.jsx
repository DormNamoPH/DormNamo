import { useRef, useState } from "react";
import Avatar from "../Avatar/Avatar.jsx";
import { KINDS } from "../../lib/upload.js";
import "./PhotoPicker.css";

// Your profile picture: keep it, upload another, or remove it (initials show instead).
// Saves at once, through `auth` (useAuth), so it is the same in the welcome step and in Edit profile.
// `name` is the name being typed, so the initials match it before it is saved.
export default function PhotoPicker({ auth, name }) {
  const input = useRef(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const image = auth.user?.image ?? null;
  const fromGoogle = !!image && image.includes("googleusercontent.com");

  async function run(job) {
    setBusy(true);
    setError("");
    try {
      await job();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  function picked(e) {
    const file = e.target.files[0];
    e.target.value = ""; // the same file can be picked again after an error
    if (file) run(() => auth.setPhoto(file));
  }

  return (
    <div className="pp">
      <Avatar name={name || auth.user?.name} image={image} size="lg" />
      <div className="pp-side">
        <p className="pp-note">
          {busy
            ? "Saving…"
            : fromGoogle
              ? "This is your Google photo."
              : image
                ? "Your own photo."
                : "No photo: your first letter shows instead."}
        </p>
        <div className="pp-actions">
          <button type="button" className="pp-btn" disabled={busy} onClick={() => input.current.click()}>
            {image ? "Upload another" : "Upload a photo"}
          </button>
          {image && (
            <button type="button" className="pp-btn" disabled={busy} onClick={() => run(auth.removePhoto)}>
              Remove
            </button>
          )}
        </div>
        <input ref={input} type="file" accept={KINDS.join(",")} hidden onChange={picked} />
        {error && (
          <p className="pp-err" role="alert">
            {error}
          </p>
        )}
      </div>
    </div>
  );
}
