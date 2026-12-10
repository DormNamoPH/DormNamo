import { useEffect, useRef, useState } from "react";
import Icon from "../Icon/Icon.jsx";
import PhotoPicker from "../PhotoPicker/PhotoPicker.jsx";
import "../Setup/Setup.css";
import "./ProfileDialog.css";

const ROLE_NAME = { student: "Student", owner: "Landowner", admin: "Admin" };

// Edit profile, from the header menu: your display name and picture. The role is shown, not
// offered: it was chosen once in the welcome step. The picture saves as soon as it is picked.
export default function ProfileDialog({ open, onClose, auth }) {
  const dialogRef = useRef(null);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  // each time it opens, start from the saved name, with no old message showing
  const [wasOpen, setWasOpen] = useState(false);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setName(auth.user?.name ?? "");
      setNote("");
      setError("");
    }
  }

  useEffect(() => {
    const dialog = dialogRef.current;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setNote("");
    setError("");
    try {
      await auth.rename(name.trim());
      setNote("Saved.");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  // a click on the backdrop lands on the <dialog> itself, never on its contents
  const onBackdrop = (e) => e.target === dialogRef.current && dialogRef.current.close();
  const user = auth.user;

  return (
    <dialog className="pd" ref={dialogRef} aria-labelledby="pdTitle" onClose={onClose} onClick={onBackdrop}>
      <button className="dlg-x" type="button" aria-label="Close" onClick={() => dialogRef.current.close()}>
        <Icon name="close" />
      </button>
      {user && (
        <form className="pd-body" onSubmit={submit}>
          <h2 id="pdTitle">Edit profile</h2>
          <p className="pd-who">
            {ROLE_NAME[user.role] ?? "Member"} · {user.email}
          </p>

          <div className="su-photo">
            <span className="su-label">Profile picture</span>
            <PhotoPicker auth={auth} name={name} />
          </div>

          <label className="su-field">
            <span>Display name</span>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoComplete="name"
              required
              minLength={2}
              maxLength={60}
            />
            <small className="su-hint">
              {user.role === "owner"
                ? "Shown to the people you chat with, and to everyone on your listings."
                : "Shown to the people you chat with. Reviews show only your first name."}
            </small>
          </label>

          <p className={error ? "su-err" : "pd-ok"} role="status">
            {error || note}
          </p>
          <button className="btn btn-gold su-go" type="submit" disabled={busy || name.trim() === user.name}>
            {busy ? "Saving…" : "Save name"}
          </button>
        </form>
      )}
    </dialog>
  );
}
