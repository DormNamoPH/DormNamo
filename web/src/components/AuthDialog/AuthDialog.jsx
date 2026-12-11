import { useEffect, useRef, useState } from "react";
import Icon from "../Icon/Icon.jsx";
import { AUTH_RETURN_ERROR } from "../../lib/authReturn.js";
import "./AuthDialog.css";

const TEXT = {
  signup: {
    title: "Create your account",
    lead: "Save rooms and pick up where you left off, on any phone or computer. Then choose how you use DormNamo, your name and a photo.",
  },
  signin: {
    title: "Sign in",
    lead: "Welcome back. Sign in with your Google account to see your saved rooms.",
  },
};

// Sign in and Create account in one native <dialog>. `mode` is "signin", "signup" or null (closed).
// Both are the same Google button: Google says whether the account is new, and a new one is set
// up afterwards (components/Setup). `startRole` "owner" (from a landowner button) only pre-picks
// "List my place" there.
export default function AuthDialog({ mode, startRole = "student", onClose, auth }) {
  const dialogRef = useRef(null);
  const [error, setError] = useState(AUTH_RETURN_ERROR ?? ""); // a failed Google sign-in shows here
  const [busy, setBusy] = useState(false);
  const t = TEXT[mode ?? "signin"];

  useEffect(() => {
    const dialog = dialogRef.current;
    if (mode && !dialog.open) dialog.showModal();
    if (!mode && dialog.open) dialog.close();
  }, [mode]);

  function handleClose() {
    setError("");
    onClose();
  }

  async function google() {
    setBusy(true);
    setError("");
    try {
      await auth.signInWithGoogle(startRole === "owner" ? "owner" : null);
    } catch (err) {
      setError(err.message);
      setBusy(false); // only on failure: on success the page is already on its way to Google
    }
  }

  // a click on the backdrop lands on the <dialog> itself, never on its contents
  const onBackdrop = (e) => e.target === dialogRef.current && dialogRef.current.close();

  return (
    <dialog className="auth" ref={dialogRef} aria-labelledby="authTitle" onClose={handleClose} onClick={onBackdrop}>
      <button className="dlg-x" type="button" aria-label="Close" onClick={() => dialogRef.current.close()}>
        <Icon name="close" />
      </button>

      <div className="auth-body">
        <span className="auth-mark" aria-hidden="true">
          <Icon name="home" />
        </span>
        <h2 id="authTitle">{t.title}</h2>
        <p className="auth-lead">{t.lead}</p>

        <p className="auth-error" role="alert">
          {error}
        </p>

        <button className="auth-google" type="button" onClick={google} disabled={busy}>
          <GoogleMark />
          {busy ? "Opening Google…" : "Continue with Google"}
        </button>
        <p className="auth-switch">New or returning, it is the same button.</p>
        {/* a link closes the dialog, or the page it opens would sit hidden behind it */}
        <p className="auth-terms">
          By continuing you agree to the{" "}
          <a href="#/terms" onClick={() => dialogRef.current.close()}>
            terms
          </a>{" "}
          and{" "}
          <a href="#/privacy" onClick={() => dialogRef.current.close()}>
            privacy notice
          </a>
          .
        </p>

        <button type="button" className="auth-link auth-guest" onClick={() => dialogRef.current.close()}>
          Continue as guest (saved on this device only)
        </button>
      </div>
    </dialog>
  );
}

// Google's own "G" in its four colours, as their sign-in branding rules ask.
function GoogleMark() {
  return (
    <svg className="auth-g" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  );
}
