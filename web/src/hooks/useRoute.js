import { useEffect, useState } from "react";

// Where the page is, kept in the address bar after the "#". The hash is used instead of a real
// path because a real path needs the server to answer every URL with index.html; a hash never
// reaches the server, so a link works on any host, including a plain static one.
//
//   (nothing) or #/        the home page
//   #/room/12-shades-...   one listing, by id; the words after the id are only for the reader
//   #/landowners           the landowner's page: their listings, or how to start listing
//   #/landowners/new       the form for adding a place
//   #/landowners/12/edit   the form for changing place 12
//   #/messages             the messenger: your conversations
//   #/messages/7           the messenger with conversation 7 open
//   #/privacy              the privacy notice
//   #/terms                the terms of service
//   #/discover             Discover: a vertical feed of rooms, best match first
//
// The back button works because changing the hash is a history entry the browser already keeps.

// "Shades of Gray Boarding House" -> "shades-of-gray-boarding-house"
function slug(text) {
  return (text || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60);
}

// The link to one listing. Keep the id first so the words can change without breaking old links.
export function roomHref(h) {
  const name = slug(h.n);
  return `#/room/${h.id}${name ? `-${name}` : ""}`;
}

// Go somewhere. `replace` swaps the current history entry instead of adding one, which is right
// when the page is correcting itself (an unknown room going home), not when the reader chose.
export function go(href, replace = false) {
  fresh = true;
  if (!replace) keepHomeScroll(); // a replace overwrites this entry, so there is nothing to come back to
  if (replace) history.replaceState(null, "", href || "#/");
  else location.hash = href || "#/";
  // replaceState does not fire hashchange, so tell the app ourselves
  if (replace) dispatchEvent(new HashChangeEvent("hashchange"));
}

function read() {
  const hash = location.hash.replace(/^#/, "");
  const room = /^\/room\/(\d+)/.exec(hash);
  if (room) return { name: "room", id: Number(room[1]) };
  if (/^\/landowners\/new\/?$/.test(hash)) return { name: "landowners", view: "new" };
  const edit = /^\/landowners\/(\d+)\/edit\/?$/.exec(hash);
  if (edit) return { name: "landowners", view: "edit", id: Number(edit[1]) };
  if (/^\/landowners\/?/.test(hash)) return { name: "landowners", view: "list" };
  const chat = /^\/messages\/(\d+)\/?$/.exec(hash);
  if (chat) return { name: "messages", id: Number(chat[1]) };
  if (/^\/messages\/?$/.test(hash)) return { name: "messages", id: null };
  if (/^\/privacy\/?$/.test(hash)) return { name: "privacy" };
  if (/^\/terms\/?$/.test(hash)) return { name: "terms" };
  if (/^\/discover\/?$/.test(hash)) return { name: "discover" };
  return { name: "home" };
}

// Was this move a link or go() (fresh: the page should start where the link points), or the back
// and forward buttons (the browser puts the old scroll position back, and nothing should move it)?
// A hashchange alone cannot tell, so a click on any "#" link marks the next one as fresh.
let fresh = false;
let previous = null; // the route before this one, for backToRooms
addEventListener(
  "click",
  (e) => {
    if (!e.target.closest?.('a[href^="#"]')) return;
    fresh = true;
    keepHomeScroll();
  },
  true,
);

// Leaving the home page by a link: write its scroll position into its own history entry, so Back
// can put the reader exactly there (App.jsx). The browser's own restore is not enough: as the
// home page replaces a room page, Chrome's scroll anchoring holds the footer still and shoves the
// page down by the difference in height, near the end of the room list, then the smooth scroll
// set on <html> glides back up. Saved now because by the time hashchange fires, the entry is gone.
function keepHomeScroll() {
  if (read().name === "home") history.replaceState({ ...history.state, y: scrollY }, "");
}

// "All rooms" from a room page: back to the list. If the reader came from it, this is the back
// button, which returns them to the very card they opened; otherwise the top of the room list.
export function backToRooms() {
  if (previous === "home") {
    fresh = false; // the click that got here marked a link; this is the back button, so keep its scroll
    history.back();
  } else go("#rooms");
}

export function useRoute() {
  // `fresh` is false on the first load: a reload handles its own scroll (main.jsx)
  const [route, setRoute] = useState(() => ({ ...read(), fresh: false }));

  useEffect(() => {
    let current = read().name;
    const onChange = () => {
      // read now: React may run a state update later. `y` is the scroll this entry was left at,
      // only for Back and Forward; a link starts where it points.
      const next = { ...read(), fresh, y: fresh ? null : (history.state?.y ?? null) };
      fresh = false;
      previous = current;
      current = next.name;
      setRoute(next);
    };
    addEventListener("hashchange", onChange);
    return () => removeEventListener("hashchange", onChange);
  }, []);

  return route;
}
