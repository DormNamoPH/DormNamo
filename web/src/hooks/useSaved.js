import { useEffect, useState } from "react";
import { HOUSES } from "../data/houses.js";

// Saved rooms (the hearts), by listing id.
// A signed-in student's hearts are stored on the server (GET/PUT/DELETE /api/saved), so they
// follow them to another device and count towards "Saved by students". Everyone else's stay in
// this browser only. The first time a student signs in here, this browser's hearts move to
// their account.
const KEY = "dn2:saved-ids";
const OLD_KEY = "dn2:saved"; // before ids: a list of listing names

function read(key) {
  try {
    const value = JSON.parse(localStorage.getItem(key) || "[]");
    return Array.isArray(value) ? value : [];
  } catch {
    return []; // storage blocked or broken JSON: start empty
  }
}

// This browser's hearts. Old ones saved by name are matched to the built-in listings once,
// then the old list is dropped, even an empty one, so no stray key is left behind.
function loadLocal() {
  const ids = read(KEY).filter(Number.isInteger);
  const old = read(OLD_KEY);
  try {
    localStorage.removeItem(OLD_KEY);
  } catch {
    // storage blocked: it is read again next time, which is harmless
  }
  if (!old.length) return ids;
  const fromNames = HOUSES.filter((h) => old.includes(h.n)).map((h) => h.id);
  return [...new Set([...ids, ...fromNames])];
}

const call = (method, id = "") => fetch(`/api/saved${id === "" ? "" : `/${id}`}`, { method });

// `onCounted` runs after a student's save reaches the server, so the page can fetch the new
// counts.
export function useSaved(user, onCounted) {
  const student = user?.role === "student" ? user.id : null;
  // passing the function (not loadLocal()) means it runs only on the first render
  const [local, setLocal] = useState(loadLocal);
  // kept with whose they are, so a new sign-in never shows the last person's hearts
  const [server, setServer] = useState({ userId: null, ids: [] });

  // whenever this browser's list changes, write it back
  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(local));
    } catch {
      // private mode or full storage: the heart still works for this visit
    }
  }, [local]);

  // A student signed in: move this browser's hearts to the account, then read the account's.
  useEffect(() => {
    if (!student) return;
    let live = true;
    const pending = loadLocal();
    Promise.all(pending.map((id) => call("PUT", id).catch(() => null)))
      .then(() => call("GET"))
      .then((res) => (res.ok ? res.json() : []))
      .catch(() => [])
      .then((ids) => {
        if (!live) return;
        setServer({ userId: student, ids: Array.isArray(ids) ? ids : [] });
        if (pending.length) {
          setLocal([]); // they live on the account now
          onCounted?.();
        }
      });
    return () => {
      live = false;
    };
    // onCounted is a new function each render; only a new student should run this again
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [student]);

  const ids = student ? (server.userId === student ? server.ids : []) : local;

  async function toggle(id) {
    const on = !ids.includes(id);
    if (!student) {
      setLocal((list) => (on ? [...list, id] : list.filter((n) => n !== id)));
      return;
    }
    // shown at once; put back if the server says no
    const flip = (want) =>
      setServer((s) => ({ ...s, ids: want ? [...s.ids.filter((n) => n !== id), id] : s.ids.filter((n) => n !== id) }));
    flip(on);
    try {
      const res = await call(on ? "PUT" : "DELETE", id);
      if (!res.ok) throw new Error();
      onCounted?.();
    } catch {
      flip(!on);
    }
  }

  // `ids` and `ready` feed the taste neuron (lib/taste.js); `ready` is false while a student's
  // hearts are still on their way from the server
  const ready = !student || server.userId === student;
  return { ids, ready, isSaved: (id) => ids.includes(id), toggle };
}
