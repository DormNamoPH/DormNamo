// Finds photo files at Cloudinary that no listing, chat or account uses any more, and deletes them.
//
//   npm run sweep-photos            lists what it would delete, deletes nothing
//   npm run sweep-photos -- --delete    deletes them
//
// Why it is needed: deleting a listing or an account removes its photo rows and chat messages in
// the database by itself (ON DELETE CASCADE), and the server never sees it happen, so the files
// stay at Cloudinary. A failed delete in DELETE /api/listings/:id/photos/:photoId leaves one behind too.
// Run it now and then; it is safe to run any time.
import { db } from "../db.js";
import { cloudinary, destroyPhoto } from "../photos.js";

// Listing photos and profile pictures are public ("upload"); chat photos are private ("authenticated"), and
// Cloudinary lists and deletes the two kinds separately. `used` is the query for the files in use.
const KINDS = [
  { type: "upload", prefix: "dormnamo/listings/", used: "select public_id from listing_photos" },
  // a deleted account, or a picture replaced while Cloudinary was unreachable, leaves one behind
  { type: "upload", prefix: "dormnamo/avatars/", used: `select photo_public_id as public_id from "user" where photo_public_id is not null` },
  {
    type: "authenticated",
    prefix: "dormnamo/chats/",
    used: "select data->>'publicId' as public_id from messages where kind = 'photo'",
  },
];
// An upload reaches Cloudinary a moment before the page saves its row. Anything newer than this
// may be one of those, so it is left alone.
const GRACE_MS = 60 * 60 * 1000;

const keys = cloudinary();
if (!keys) {
  console.log("No Cloudinary keys in server/.env, so there is nothing to sweep.");
  process.exit(0);
}
const doDelete = process.argv.includes("--delete");

// Every image of one type under one folder, page by page (the Admin API's "resources", 500 a page)
async function allFiles(type, prefix) {
  const auth = "Basic " + Buffer.from(`${keys.apiKey}:${keys.apiSecret}`).toString("base64");
  const files = [];
  let cursor = "";
  do {
    const url = new URL(`https://api.cloudinary.com/v1_1/${keys.cloudName}/resources/image/${type}`);
    url.searchParams.set("prefix", prefix);
    url.searchParams.set("max_results", "500");
    if (cursor) url.searchParams.set("next_cursor", cursor);
    const res = await fetch(url, { headers: { Authorization: auth } });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(`Cloudinary said ${res.status}: ${data.error?.message ?? "no reason given"}`);
    files.push(...data.resources);
    cursor = data.next_cursor ?? "";
  } while (cursor);
  return files;
}

// Chat photos go 6 months after a chat's last message (the privacy page promises it). The
// message stays as "Photo expired"; dropping its publicId makes the file unused, so the loop
// below deletes it in the same run.
const DUE = `t.id = m.thread_id and m.kind = 'photo' and m.data ? 'publicId'
  and t.updated_at < now() - interval '6 months'`;

try {
  if (doDelete) {
    const { rowCount } = await db.query(
      `update messages m set data = (m.data - 'publicId') || '{"expired": true}' from threads t where ${DUE}`
    );
    console.log(`Expired ${rowCount} chat photos from chats quiet for 6 months.`);
  } else {
    const { rows } = await db.query(`select count(*)::int n from messages m, threads t where ${DUE}`);
    console.log(`${rows[0].n} chat photos are due to expire (chats quiet for 6 months).`);
  }
  for (const kind of KINDS) {
    const files = await allFiles(kind.type, kind.prefix);
    const { rows } = await db.query(kind.used);
    const used = new Set(rows.map((r) => r.public_id));
    const now = Date.now();
    const unused = files.filter((f) => !used.has(f.public_id) && now - new Date(f.created_at) > GRACE_MS);

    console.log(`${kind.prefix}: ${files.length} files at Cloudinary, ${used.size} in use, ${unused.length} unused.`);
    for (const f of unused) console.log(`  ${f.public_id}  (uploaded ${f.created_at})`);

    if (!unused.length) {
      // nothing to do
    } else if (!doDelete) {
      console.log("Nothing deleted. Run again with --delete to remove them.");
    } else {
      let gone = 0;
      for (const f of unused) if (await destroyPhoto(f.public_id, kind.type)) gone++;
      console.log(`Deleted ${gone} of ${unused.length}.`);
    }
  }
} catch (err) {
  console.error(err.message);
  process.exitCode = 1;
} finally {
  await db.end();
}
