import { useEffect, useState } from "react";

// Who is signed in, and the three things you can do about it. The login cookie is httpOnly:
// this code never sees it, the browser just sends it with every /api request.
// Contract for every call here: docs/api.md, "Logins".

async function post(path, body) {
  const res = await fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  // Better Auth sends { message }, our own routes send { error }
  if (!res.ok) throw new Error(data.message || data.error || "Something went wrong. Try again.");
  return data;
}

export function useAuth() {
  const [user, setUser] = useState(null); // null = guest
  const [ready, setReady] = useState(false); // false until /api/me answers, so the header doesn't flicker

  // ask the server who is signed in; any failure means "guest"
  async function refresh() {
    let who = null;
    try {
      const res = await fetch("/api/me");
      if (res.ok) who = (await res.json()).user;
    } catch {
      // server down: carry on as a guest
    }
    setUser(who);
    setReady(true);
  }

  // once, when the page loads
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

  async function signIn({ email, password }) {
    await post("/api/auth/sign-in/email", { email, password });
    await refresh();
  }

  async function signUp({ name, email, password, role }) {
    await post("/api/auth/sign-up/email", { name, email, password, role });
    await refresh();
  }

  async function signOut() {
    await post("/api/auth/sign-out", {});
    setUser(null);
  }

  return { user, ready, signIn, signUp, signOut };
}
