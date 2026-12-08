import { useEffect, useRef, useState } from "react";
import Icon from "../Icon/Icon.jsx";
import "./AuthDialog.css";

const TEXT = {
  signup: {
    title: "Create your account",
    lead: "Save rooms and pick up where you left off, on any phone or computer.",
    button: "Create account",
    busy: "Creating account…",
    switchAsk: "Already have an account?",
    switchTo: "Sign in",
  },
  signin: {
    title: "Sign in",
    lead: "Welcome back. Sign in to see your saved rooms.",
    button: "Sign in",
    busy: "Signing in…",
    switchAsk: "New to DormNamo?",
    switchTo: "Create an account",
  },
};

// Landowners can rent too, so two choices cover everyone. The role only unlocks listing a place.
const ROLES = [
  { value: "student", title: "Find a room", note: "Student or tenant" },
  { value: "owner", title: "List my place", note: "Landowner. You can rent too" },
];

// Sign in and Create account in one native <dialog>. `mode` is "signin", "signup" or null (closed).
// `startRole` is the role Create account starts on: "owner" when opened from a landowner button,
// so a landowner who does not notice the choice still gets an account that can list.
export default function AuthDialog({ mode, startRole = "student", onMode, onClose, auth }) {
  const dialogRef = useRef(null);
  const [form, setForm] = useState({ name: "", email: "", password: "", role: "student" });
  // Each time the dialog opens (or switches mode), start the role choice where the opener asked.
  // Done while rendering, not in an effect, so the right choice shows on the very first frame.
  const [openedAs, setOpenedAs] = useState(null);
  if (mode !== openedAs) {
    setOpenedAs(mode);
    if (mode === "signup") setForm((f) => ({ ...f, role: startRole }));
  }
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const t = TEXT[mode ?? "signin"];

  useEffect(() => {
    const dialog = dialogRef.current;
    if (mode && !dialog.open) dialog.showModal();
    if (!mode && dialog.open) dialog.close();
  }, [mode]);

  // switching between Sign in and Create account starts with no old error showing
  function switchMode() {
    setError("");
    onMode(mode === "signup" ? "signin" : "signup");
  }

  function handleClose() {
    setError("");
    onClose();
  }

  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      if (mode === "signup") await auth.signUp(form);
      else await auth.signIn(form);
      setForm({ name: "", email: "", password: "", role: "student" }); // never keep a password around
      dialogRef.current.close();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  // a click on the backdrop lands on the <dialog> itself, never on its contents
  const onBackdrop = (e) => e.target === dialogRef.current && dialogRef.current.close();

  return (
    <dialog className="auth" ref={dialogRef} aria-labelledby="authTitle" onClose={handleClose} onClick={onBackdrop}>
      <button className="dlg-x" type="button" aria-label="Close" onClick={() => dialogRef.current.close()}>
        <Icon name="close" />
      </button>

      <form className="auth-body" onSubmit={submit}>
        <span className="auth-mark" aria-hidden="true">
          <Icon name="home" />
        </span>
        <h2 id="authTitle">{t.title}</h2>
        <p className="auth-lead">{t.lead}</p>

        {mode === "signup" && (
          <>
            <label className="auth-field">
              <span>Name</span>
              <input value={form.name} onChange={set("name")} autoComplete="name" required maxLength={80} />
            </label>

            <fieldset className="auth-roles">
              <legend>I'm here to</legend>
              <div className="auth-role-row">
                {ROLES.map((r) => (
                  <label key={r.value} className="auth-role">
                    <input type="radio" name="role" value={r.value} checked={form.role === r.value} onChange={set("role")} />
                    <strong>{r.title}</strong>
                    <small>{r.note}</small>
                  </label>
                ))}
              </div>
            </fieldset>
          </>
        )}

        <label className="auth-field">
          <span>Email</span>
          <input type="email" value={form.email} onChange={set("email")} autoComplete="email" required />
        </label>

        <label className="auth-field">
          <span>Password</span>
          <span className="auth-pass">
            <input
              type={showPassword ? "text" : "password"}
              value={form.password}
              onChange={set("password")}
              autoComplete={mode === "signup" ? "new-password" : "current-password"}
              required
              minLength={mode === "signup" ? 8 : undefined}
              maxLength={128}
              aria-describedby={mode === "signup" ? "passHint" : undefined}
            />
            <button
              type="button"
              className="auth-eye"
              aria-label={showPassword ? "Hide password" : "Show password"}
              aria-pressed={showPassword}
              onClick={() => setShowPassword(!showPassword)}
            >
              <Icon name={showPassword ? "eyeOff" : "eye"} />
            </button>
          </span>
          {mode === "signup" && (
            <small className="auth-hint" id="passHint">
              At least 8 characters.
            </small>
          )}
        </label>

        <p className="auth-error" role="alert">
          {error}
        </p>

        <button className="auth-go" type="submit" disabled={busy}>
          {busy ? t.busy : t.button}
        </button>

        <p className="auth-switch">
          {t.switchAsk}{" "}
          <button type="button" className="auth-link" onClick={switchMode}>
            {t.switchTo}
          </button>
        </p>
        <button type="button" className="auth-link auth-guest" onClick={() => dialogRef.current.close()}>
          Continue as guest (saved on this device only)
        </button>
      </form>
    </dialog>
  );
}
