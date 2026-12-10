import { useLayoutEffect, useState } from "react";
import PhotoPicker from "../PhotoPicker/PhotoPicker.jsx";
import { clearRoleHint, readRoleHint } from "../../lib/roleHint.js";
import "./Setup.css";

// Landowners can rent too, so two choices cover everyone. The role only unlocks listing a place.
const ROLES = [
  { value: "student", title: "Find a room", note: "Student or tenant" },
  { value: "owner", title: "List my place", note: "Landowner. You can rent too" },
];

// The welcome step after a first Google sign-in. App shows it instead of every page until it is
// done, so a new account always has a role and a name it chose. The role is set once, here;
// the server refuses to change it afterwards. The picture saves as soon as it is picked.
export default function Setup({ auth }) {
  // starts on "List my place" when the sign-in began from a landowner button
  const [role, setRole] = useState(readRoleHint);
  const [name, setName] = useState(auth.user.name ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  // a new page: start at its top, before it paints
  useLayoutEffect(() => {
    scrollTo({ top: 0, behavior: "instant" });
  }, []);

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await auth.setup({ role, name: name.trim() });
      clearRoleHint();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <section className="su wrap" aria-labelledby="suTitle">
      <form className="su-card" onSubmit={submit}>
        <h1 id="suTitle">Welcome to DormNamo</h1>
        <p className="su-lead">Three quick things, then you are in.</p>

        <fieldset className="su-roles">
          <legend>I'm here to</legend>
          <div className="su-role-row">
            {ROLES.map((r) => (
              <label key={r.value} className="su-role">
                <input type="radio" name="role" value={r.value} checked={role === r.value} onChange={() => setRole(r.value)} />
                <strong>{r.title}</strong>
                <small>{r.note}</small>
              </label>
            ))}
          </div>
          <small className="su-hint">You choose this once. It cannot be changed later.</small>
        </fieldset>

        <label className="su-field">
          <span>Display name</span>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            autoComplete="name"
            required
            minLength={2}
            maxLength={60}
            aria-describedby="suNameHint"
          />
          <small className="su-hint" id="suNameHint">
            {role === "owner"
              ? "Shown to the people you chat with, and to everyone on your listings."
              : "Shown to the people you chat with. Reviews show only your first name."}
          </small>
        </label>

        <div className="su-photo">
          <span className="su-label">Profile picture</span>
          <PhotoPicker auth={auth} name={name} />
          <small className="su-hint">
            {role === "owner"
              ? "Optional. It shows next to your name in chats and on your listings."
              : "Optional. It shows next to your name in chats."}
          </small>
        </div>

        <p className="su-err" role="alert">
          {error}
        </p>

        <button className="btn btn-gold su-go" type="submit" disabled={busy}>
          {busy ? "Saving…" : "Continue"}
        </button>
        <p className="su-out">
          Not your account?{" "}
          <button type="button" className="su-link" onClick={auth.signOut}>
            Sign out
          </button>
        </p>
      </form>
    </section>
  );
}
