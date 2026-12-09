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
  if (/^\/discover\/?$/.test(hash)) return { name: "discover" };
  return { name: "home" };
}

export function useRoute() {
  const [route, setRoute] = useState(read);

  useEffect(() => {
    const onChange = () => setRoute(read());
    addEventListener("hashchange", onChange);
    return () => removeEventListener("hashchange", onChange);
  }, []);

  return route;
}
