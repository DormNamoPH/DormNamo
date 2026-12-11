import { createHash } from "node:crypto";
import { db } from "./db.js";

// Photos of a listing. The files live at Cloudinary; we only keep their names.
// The promise each route keeps is in docs/api.md, under "Photos".

export const MAX_PHOTOS = 5;

// Cloudinary's keys, or null when they are not in server/.env yet. Reading them each time
// means the server does not have to restart in a fixed order.
export function cloudinary() {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;
  return cloudName && apiKey && apiSecret ? { cloudName, apiKey, apiSecret } : null;
}

// Cloudinary's rule: every parameter except file, api_key, cloud_name and resource_type,
// written as name=value, sorted by name, joined with &, then the secret stuck on the end,
// then SHA-1. The secret never leaves the server.
export function sign(params, apiSecret) {
  const text = Object.keys(params)
    .sort()
    .map((k) => `${k}=${params[k]}`)
    .join("&");
  return createHash("sha1").update(text + apiSecret).digest("hex");
}

// Deletes one file at Cloudinary (the Upload API's "destroy", signed like an upload).
// `invalidate` also clears the CDN's cached copies, so a removed photo stops loading for
// everyone, not only for new visitors. True when the file is gone, including when Cloudinary
// says it was never there; false when Cloudinary could not be reached or said no. A false is
// not fatal: scripts/sweep-photos.js removes any file the database no longer knows.
// `type` is "authenticated" for a chat photo (see below): Cloudinary keeps the two kinds apart.
export async function destroyPhoto(publicId, type = "upload") {
  const keys = cloudinary();
  if (!keys) return false;
  const params = { invalidate: "true", public_id: publicId, timestamp: Math.floor(Date.now() / 1000), type };
  const body = new URLSearchParams({ ...params, api_key: keys.apiKey, signature: sign(params, keys.apiSecret) });
  try {
    const res = await fetch(`https://api.cloudinary.com/v1_1/${keys.cloudName}/image/destroy`, { method: "POST", body });
    const data = await res.json().catch(() => ({}));
    return res.ok && (data.result === "ok" || data.result === "not found");
  } catch {
    return false;
  }
}

// Every listing's photos go in its own folder, so a signature for one listing cannot be
// used to drop files into another.
export const folderFor = (listingId) => `dormnamo/listings/${listingId}`;

// The address the page loads. f_auto picks the best format the browser takes and q_auto
// the smallest quality that still looks right, so a phone does not download a huge file.
export const photoUrl = (cloudName, publicId, width = 800) =>
  `https://res.cloudinary.com/${cloudName}/image/upload/f_auto,q_auto,w_${width}/${publicId}`;

/* ---------- profile pictures ---------- */

// An uploaded profile picture lives in its owner's folder, public like a listing photo (it is
// shown next to their name). Cloudinary shrinks it to 512 px on arrival; the signature carries
// that, so a browser cannot skip it.
export const avatarFolderFor = (userId) => `dormnamo/avatars/${userId}`;
export const AVATAR_INCOMING = "c_limit,h_512,w_512";

// A square crop around the face, small: it is never shown bigger than about 100 px.
export const avatarUrl = (cloudName, publicId) =>
  `https://res.cloudinary.com/${cloudName}/image/upload/c_fill,g_face,h_256,w_256/f_auto,q_auto/${publicId}`;

/* ---------- chat photos ---------- */

// A photo sent in a chat is private, unlike a listing's. It is uploaded as "authenticated":
// Cloudinary then refuses to show it unless the address carries a signature made with our
// secret, and the server makes one only for the people in the chat (and an admin reading a
// reported chat). A signed address does not expire, so anyone a member passes it to can open
// it; the privacy page says so.
export const chatFolderFor = (threadId) => `dormnamo/chats/${threadId}`;

// Chat photos are stored smaller than a listing's: a quick look at a room or a receipt, not
// the shop window. The browser shrinks them to this already; the upload's signature also
// carries it as an "incoming transformation", so Cloudinary shrinks anything bigger before
// storing it, even from a browser that skipped the shrinking.
export const CHAT_MAX_SIDE = 1280;
export const CHAT_INCOMING = `c_limit,h_${CHAT_MAX_SIDE},w_${CHAT_MAX_SIDE}`;

// Cloudinary's rule for a signed address: the part after the signature (transformation, then
// public id), our secret stuck on the end, SHA-1, URL-safe base64, first 8 characters.
// With no width, the address is the stored file itself, so Cloudinary makes no extra copy.
export function chatPhotoUrl(keys, publicId, width = null) {
  const path = width ? `f_auto,q_auto,w_${width}/${publicId}` : publicId;
  const sig = createHash("sha1").update(path + keys.apiSecret).digest("base64url").slice(0, 8);
  return `https://res.cloudinary.com/${keys.cloudName}/image/authenticated/s--${sig}--/${path}`;
}

// A photo message's `data` as the page gets it: signed addresses instead of the file's name.
// Null addresses when Cloudinary is not set up, so the page shows "Photo unavailable".
export function chatPhotoToApi(data) {
  // an expired photo has no file left (sweep-photos), so no address either
  const keys = data.publicId ? cloudinary() : null;
  return {
    expired: !!data.expired,
    // the bubble is 260 px wide: 640 covers a sharp phone screen with one resized copy
    url: keys ? chatPhotoUrl(keys, data.publicId, 640) : null,
    full: keys ? chatPhotoUrl(keys, data.publicId) : null, // the stored file, opened in a new tab
    width: data.width,
    height: data.height,
  };
}

function toApi(row, cloudName) {
  return {
    id: row.id,
    url: photoUrl(cloudName, row.public_id),
    width: row.width,
    height: row.height,
    credit: row.credit,
  };
}

// The photos of many listings at once, as { [listingId]: [photo, ...] }. One query for the
// whole page: asking per listing would be 13 queries for 13 cards.
export async function photosByListing(listingIds) {
  const keys = cloudinary();
  const empty = Object.fromEntries(listingIds.map((id) => [id, []]));
  if (!keys || listingIds.length === 0) return empty;

  const { rows } = await db.query(
    `select id, listing_id, public_id, width, height, credit
       from listing_photos
      where listing_id = any($1::int[])
      order by listing_id, position, id`,
    [listingIds]
  );
  for (const row of rows) empty[row.listing_id].push(toApi(row, keys.cloudName));
  return empty;
}

export { toApi as photoToApi };
