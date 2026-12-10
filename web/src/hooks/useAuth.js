import { useEffect, useState } from "react";
import { upload } from "../lib/upload.js";
import { ROLE_HINT_KEY } from "../lib/roleHint.js";

// Who is signed in, signing in (Google only) or out, and your own name and picture. The login
// cookie is httpOnly: this code never sees it, the browser just sends it with every /api request.
// Contract for every call here: docs/api.md, "Logins" and "Your account".

async function send(method, path, body) {
  const res = await fetch(path, {
    method,
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  // Better Auth sends { message }, our own routes send { error }
  if (!res.ok) throw new Error(data.message || data.error || "Something went wrong. Try again.");
  return data;
}

// A profile picture is never shown bigger than about 100 px; 512 leaves room for sharp screens.
const AVATAR_SIZE = { maxSide: 512, quality: 0.85 };

export function useAuth() {
  // null = guest. `setUp` false means the welcome step (components/Setup) still has to run.
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false); // false until /api/me answers, so the header doesn't flicker

  // once, when the page loads (also how a Google sign-in shows up: it ends on a fresh page load);
  // any failure means "guest"
  useEffect(() => {
    let active = true;
    fetch("/api/me")
      .then((res) => (res.ok ? res.json() : { user: null }))
      .catch(() => ({ user: null }))
      .then((data) => {
        if (!active) return; // the page went away before the answer
        setUser(data.user);
        setReady(true);
      });
    return () => {
      active = false;
    };
  }, []);

  // Leaves the page for Google and comes back signed in, to the same page. A failure comes back
  // as "/?error=..." (lib/authReturn.js). `roleHint` ("owner" from a landowner button) only
  // pre-picks the role in the welcome step; it is kept for this tab only and asks nothing of
  // the server.
  async function signInWithGoogle(roleHint) {
    try {
      if (roleHint) sessionStorage.setItem(ROLE_HINT_KEY, roleHint);
      else sessionStorage.removeItem(ROLE_HINT_KEY);
    } catch {
      // storage blocked: the welcome step just starts on "Find a room"
    }
    const back = window.location.origin + "/";
    const { url } = await send("POST", "/api/auth/sign-in/social", {
      provider: "google",
      callbackURL: back + window.location.hash,
      errorCallbackURL: back,
      disableRedirect: true, // we get the Google address back and go there ourselves
    });
    window.location.assign(url);
  }

  async function signOut() {
    await send("POST", "/api/auth/sign-out", {});
    setUser(null);
  }

  // Each of these answers with the account as it is now, which replaces what the page holds.
  const keep = (data) => setUser(data.user);
  const setup = async ({ role, name }) => keep(await send("POST", "/api/me/setup", { role, name }));
  const rename = async (name) => keep(await send("PATCH", "/api/me", { name }));
  const setPhoto = async (file) => keep(await upload("/api/me", file, AVATAR_SIZE));
  const removePhoto = async () => keep(await send("DELETE", "/api/me/photo"));

  return { user, ready, signInWithGoogle, signOut, setup, rename, setPhoto, removePhoto };
}
