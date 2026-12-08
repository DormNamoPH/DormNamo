import { useEffect, useState } from "react";
import { upload } from "../lib/upload.js";

// Messages, from the server. Contract: docs/api.md, "Messages".
// The server cannot push a new message to the page, so the page asks again on a timer while
// Messages is open: the list every 15 s, the open chat every 5 s (asking only for newer messages).
const LIST_EVERY = 15000;
const CHAT_EVERY = 5000;

async function ask(url, options) {
  const res = await fetch(url, options);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Could not reach DormNamo. Check your connection.");
  return data;
}

// "I'm interested · Message": opens (or reopens) the chat about a place. Returns the chat's id.
export async function startInterest(listingId, note = "") {
  const data = await ask(`/api/listings/${listingId}/interest`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(note ? { note } : {}),
  });
  return data.threadId;
}

// Every chat the signed-in person is in. `active` is true while the Messages page is open,
// which is the only time it keeps checking.
export function useThreads(user, active) {
  const userId = user?.id ?? null;
  // kept with whose they are, so a new sign-in never shows the last person's chats
  const [loaded, setLoaded] = useState({ userId: null, rows: [] });
  const [tick, setTick] = useState(0); // bumped to fetch again at once (after sending)

  const theirs = loaded.userId === userId;
  const rows = theirs ? loaded.rows : [];
  const ready = theirs || !userId;

  useEffect(() => {
    if (!userId || !active) return;
    let live = true;
    const load = () =>
      ask("/api/threads")
        .then((data) => live && setLoaded({ userId, rows: Array.isArray(data) ? data : [] }))
        .catch(() => live && setLoaded((l) => (l.userId === userId ? l : { userId, rows: [] })));
    load();
    const timer = setInterval(load, LIST_EVERY);
    return () => {
      live = false;
      clearInterval(timer);
    };
  }, [userId, active, tick]);

  return { rows, ready, refresh: () => setTick((n) => n + 1) };
}

// The messages of one open chat, kept fresh. `threadId` null means no chat is open.
export function useChat(threadId, user) {
  const userId = user?.id ?? null;
  // kept with the chat they belong to, so switching chats never flashes the last one
  const [loaded, setLoaded] = useState({ key: null, rows: [], missing: false });
  const key = threadId && userId ? `${userId}:${threadId}` : null;

  const mine = loaded.key === key;
  const rows = mine ? loaded.rows : [];
  const ready = mine || !key;
  const missing = mine && loaded.missing;

  useEffect(() => {
    if (!key) return;
    let live = true;
    let last = 0; // the newest message id we have: the timer only asks for newer ones
    const load = () =>
      ask(`/api/threads/${threadId}/messages?after=${last}`)
        .then((data) => {
          if (!live || !Array.isArray(data)) return;
          if (data.length) last = data[data.length - 1].id;
          // merged by id: a message this page just sent arrives again here, and must not show twice
          setLoaded((l) => {
            const have = l.key === key ? l.rows : [];
            const fresh = data.filter((d) => !have.some((r) => r.id === d.id));
            return { key, rows: [...have, ...fresh], missing: false };
          });
        })
        .catch(() => {
          // not found, or not yours: say so instead of spinning forever
          if (live) setLoaded((l) => (l.key === key ? l : { key, rows: [], missing: true }));
        });
    load();
    const timer = setInterval(load, CHAT_EVERY);
    return () => {
      live = false;
      clearInterval(timer);
    };
  }, [key, threadId]);

  // Sends a message and shows it at once from the server's answer. The timer will fetch it
  // again (it asks for everything after the newest id it saw itself); the merge above skips it.
  function show(m) {
    setLoaded((l) => (l.key === key && !l.rows.some((r) => r.id === m.id) ? { ...l, rows: [...l.rows, m] } : l));
    return m;
  }
  async function postHere(path, payload) {
    const m = await ask(`/api/threads/${threadId}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    return show(m);
  }
  const send = (body) => postHere("/messages", { body });
  // An offer: { rent, moveIn, note }. Answering one posts a system line, which is all the page
  // needs to show the offer's new status (see offerStatus in Messages.jsx).
  const offer = (fields) => postHere("/offers", fields);
  const answer = (offerId, action) => postHere(`/offers/${offerId}`, { action });
  // Cancel an agreed deal: posts a system line, like answering an offer does
  const cancel = () => postHere("/cancel", {});
  // A photo: shrunk here, sent straight to Cloudinary, then posted as a message (lib/upload.js)
  // Smaller than a listing photo: enough to read a receipt, half the storage. The server's
  // signed upload caps it at the same 1280 px whatever this sends (server/photos.js).
  const sendPhoto = async (file) =>
    show(await upload(`/api/threads/${threadId}`, file, { maxSide: 1280, quality: 0.75 }));

  // Block or unblock the other person (a direct chat only). The chat list says what changed.
  const block = (on) => ask(`/api/threads/${threadId}/block`, { method: on ? "POST" : "DELETE" });

  return { rows, ready, missing, send, offer, answer, cancel, sendPhoto, block };
}

// The people I have blocked, read when the list is opened. `onChange` runs after an unblock, so
// the chat list can show their chats as open again.
export function useBlocks(open, onChange) {
  const [loaded, setLoaded] = useState({ tick: -1, rows: [], failed: false });
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (!open) return;
    let live = true;
    ask("/api/blocks")
      .then((rows) => live && setLoaded({ tick, rows, failed: false }))
      .catch(() => live && setLoaded({ tick, rows: [], failed: true }));
    return () => {
      live = false;
    };
  }, [open, tick]);

  async function unblock(userId) {
    await ask(`/api/blocks/${encodeURIComponent(userId)}`, { method: "DELETE" });
    setTick((n) => n + 1);
    onChange?.();
  }
  return { ready: loaded.tick === tick, rows: loaded.rows, failed: loaded.failed, unblock };
}
