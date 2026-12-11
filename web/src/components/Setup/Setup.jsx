import { useLayoutEffect, useState } from "react";
import Icon from "../Icon/Icon.jsx";
import PhotoPicker from "../PhotoPicker/PhotoPicker.jsx";
import PrefsFields from "../PrefsFields/PrefsFields.jsx";
import { markAsked, readPrefs, savePrefs } from "../../hooks/useDiscover.js";
import { clearRoleHint, readRoleHint } from "../../lib/roleHint.js";
import "./Setup.css";

// Landowners can rent too, so two choices cover everyone. The role only unlocks listing a place.
const ROLES = [
  { value: "student", icon: "search", title: "Find a room", note: "Student or tenant" },
  { value: "owner", icon: "key", title: "List my place", note: "Landowner. You can rent too" },
];

// Each screen's heading and the line under it
const HEAD = {
  role: ["Welcome to DormNamo", "A few quick things, then you're in."],
  prefs: ["What matters to you?", "Discover and Namo put your best fits first. Kept in this browser, and you can change it anytime."],
  you: ["What should we call you?", "This is how you appear in chats."],
};

// The welcome step after a first Google sign-in. App shows it instead of every page until it is
// done, so a new account always has a role and a name it chose. The role is set once, here;
// the server refuses to change it afterwards. The picture saves as soon as it is picked.
//
// Screens, in order: the role; for a student, what matters in a room; then name and picture.
// The room preferences are Discover's own (dn2:discover-prefs): saved in this browser only, never
// sent to the server, the same as setting them in Discover (privacy page). Owners skip them.
export default function Setup({ auth }) {
  // starts on "List my place" when the sign-in began from a landowner button
  const [role, setRole] = useState(readRoleHint);
  const [step, setStep] = useState("role"); // "role", "prefs" (students), "you"
  const [prefs, setPrefs] = useState(readPrefs);
  const [name, setName] = useState(auth.user.name ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  // a new page: start at its top, before it paints
  useLayoutEffect(() => {
    scrollTo({ top: 0, behavior: "instant" });
  }, []);

  const steps = role === "student" ? ["role", "prefs", "you"] : ["role", "you"];
  const at = steps.indexOf(step);
  const [title, lead] = HEAD[step];

  // each screen starts at the top, as a new page would; done here, in the handler, not in an effect
  function go(next) {
    setStep(next);
    scrollTo({ top: 0, behavior: "instant" });
  }

  // Continue on the preferences screen saves them; Skip keeps whatever was there. Either way
  // Discover will not ask again.
  function prefsDone(keep) {
    if (keep) savePrefs(prefs);
    markAsked();
    go("you");
  }

  async function submit(e) {
    e.preventDefault();
    if (step === "role") return go(steps[1]);
    if (step === "prefs") return prefsDone(true);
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
    <section className="su" aria-labelledby="suTitle">
      <form className="su-card" onSubmit={submit}>
        <div className="su-progress">
          <ol className="su-bar" aria-hidden="true">
            {steps.map((s, i) => (
              <li key={s} className={i <= at ? "is-done" : ""} />
            ))}
          </ol>
          <p className="su-step">
            Step {at + 1} of {steps.length}
          </p>
        </div>

        {/* keyed by step, so each screen fades in fresh */}
        <div className="su-screen" key={step}>
          <header className="su-head">
            <h1 id="suTitle">{title}</h1>
            <p className="su-lead">{lead}</p>
          </header>

          {step === "role" && (
            <fieldset className="su-roles">
              <legend className="visually-hidden">I'm here to</legend>
              <div className="su-role-row">
                {ROLES.map((r) => (
                  <label key={r.value} className="su-role">
                    <input type="radio" name="role" value={r.value} checked={role === r.value} onChange={() => setRole(r.value)} />
                    <span className="su-role-ic">
                      <Icon name={r.icon} />
                    </span>
                    <strong>{r.title}</strong>
                    <small>{r.note}</small>
                  </label>
                ))}
              </div>
              <small className="su-hint su-center">You choose this once. It cannot be changed later.</small>
            </fieldset>
          )}

          {step === "prefs" && <PrefsFields draft={prefs} onChange={setPrefs} />}

          {step === "you" && (
            <>
              <div className="su-photo">
                <PhotoPicker auth={auth} name={name} />
                <small className="su-hint">
                  {role === "owner"
                    ? "Optional. It shows next to your name in chats and on your listings."
                    : "Optional. It shows next to your name in chats."}
                </small>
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
                  aria-describedby="suNameHint"
                />
                <small className="su-hint" id="suNameHint">
                  {role === "owner"
                    ? "Shown to the people you chat with, and to everyone on your listings."
                    : "Shown to the people you chat with. Reviews show only your first name."}
                </small>
              </label>

              <p className="su-err" role="alert">
                {error}
              </p>
            </>
          )}
        </div>

        <div className="su-acts">
          {at > 0 && (
            <button type="button" className="btn su-back" onClick={() => go(steps[at - 1])}>
              Back
            </button>
          )}
          <button className="btn btn-gold su-go" type="submit" disabled={busy}>
            {busy ? "Saving…" : step === "you" ? "Finish" : "Continue"}
          </button>
        </div>

        {step === "prefs" && (
          <button type="button" className="su-link su-skip" onClick={() => prefsDone(false)}>
            Skip for now
          </button>
        )}
        {step === "role" && (
          <p className="su-out">
            Not your account?{" "}
            <button type="button" className="su-link" onClick={auth.signOut}>
              Sign out
            </button>
          </p>
        )}
      </form>
    </section>
  );
}
