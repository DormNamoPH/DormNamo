import { Hono } from "hono";
import { zValidator } from "@hono/zod-validator";
import { db } from "./db.js";
import { auth } from "./auth.js";
import { ListingEdit, NewListing, NewPhoto, SendBack } from "./schemas.js";
import { MAX_PHOTOS, cloudinary, destroyPhoto, folderFor, photoToApi, photosByListing, sign } from "./photos.js";

// Everything under /api/listings. The promise each route keeps is in docs/api.md.
export const listings = new Hono();

// API names (camelCase) <-> database names (snake_case). One list, used by every query below,
// so a column can never be spelled two different ways. Values are always passed as $1, $2...
const COLUMN = {
  name: "name",
  type: "type",
  area: "area",
  school: "school",
  distanceKm: "distance_km",
  rent: "rent",
  contact: "contact",
  amenities: "amenities",
  description: "description",
  mapsUrl: "maps_url",
  // the API's one `location` field is two columns; see flat() below
  lat: "lat",
  lng: "lng",
};

// The pin arrives as location: { lat, lng }, or null to take it off. The queries below work
// one key per column, so it is split into lat and lng first. Left out, it stays left out.
function flat(body) {
  const { location, ...rest } = body;
  if (location === undefined) return rest;
  return { ...rest, lat: location?.lat ?? null, lng: location?.lng ?? null };
}

const SELECT = `select id, name, area, type, distance_km, rent, rating, rating_count,
                       contact, amenities, school, description, maps_url, owner_id, status,
                       review_note, lat, lng
                  from listings`;

// A listing the public may see: published, and its owner (if any) not suspended. A suspended
// owner's listings keep their status, so lifting the suspension brings them back as they were.
// Used here, in places.js and in messages.js.
// Names the table in full, so a query using it must not give `listings` an alias.
export const LIVE = `listings.status = 'published' and not exists
  (select 1 from "user" s where s.id = listings.owner_id and s.suspended_at is not null)`;

// A review the public may see (alias `r`): not taken down by an admin, and its author not
// suspended. Used here for the rating on every listing, and in reviews.js.
export const VISIBLE_REVIEW = `r.removed_reason is null and not exists
  (select 1 from "user" s where s.id = r.author_id and s.suspended_at is not null)`;

// pg hands back numeric columns as strings ("0.40"); the API promises numbers
const num = (v) => (v == null ? null : Number(v));

function toApi(r) {
  return {
    id: r.id,
    name: r.name,
    area: r.area,
    type: r.type,
    distanceKm: num(r.distance_km),
    rent: r.rent,
    rating: num(r.rating),
    ratingCount: r.rating_count,
    contact: r.contact,
    amenities: r.amenities,
    school: r.school,
    description: r.description,
    mapsUrl: r.maps_url,
    // the pin; null until someone places it. double precision arrives as a number already.
    location: r.lat == null ? null : { lat: r.lat, lng: r.lng },
    status: r.status,
    reviewNote: r.review_note ?? null, // why it was sent back; only ever set on a draft
    // someone on DormNamo can answer messages about it. The owner's id itself stays private.
    canMessage: r.owner_id != null,
  };
}

// Every listing goes out with its photos, how many students saved it, its tenants' rating and who
// listed it. One extra query each for the whole list, not one per listing.
async function withPhotos(rows) {
  const listings = rows.map(toApi);
  const ids = listings.map((l) => l.id);
  const photos = await photosByListing(ids);
  const stats = await statsFor(ids);
  for (const listing of listings) {
    listing.photos = photos[listing.id] ?? [];
    listing.savedCount = stats.saved[listing.id] ?? 0;
    listing.tenantRating = stats.rating[listing.id] ?? null;
    listing.owner = stats.owner[listing.id] ?? null;
  }
  return listings;
}

// Saves by students (014), and the average of the reviews the public can see. Tenants' stars
// are DormNamo's own and are never mixed into the Google rating.
async function statsFor(ids) {
  const saved = {};
  const rating = {};
  const owner = {};
  if (!ids.length) return { saved, rating, owner };
  const s = await db.query(
    `select sv.listing_id, count(*)::int n from saves sv join "user" u on u.id = sv.user_id
      where sv.listing_id = any($1::int[]) and u.role = 'student' group by sv.listing_id`,
    [ids]
  );
  for (const r of s.rows) saved[r.listing_id] = r.n;
  const t = await db.query(
    `select r.listing_id, count(*)::int n, round(avg(r.overall), 1)::float avg from reviews r
      where r.listing_id = any($1::int[]) and ${VISIBLE_REVIEW} group by r.listing_id`,
    [ids]
  );
  for (const r of t.rows) rating[r.listing_id] = { avg: r.avg, count: r.n };
  // The landowner's display name and picture, public on their listings (the welcome step says so).
  // Never their id or email. Imported listings have no owner on DormNamo.
  const o = await db.query(
    `select l.id, u.name, u.image from listings l join "user" u on u.id = l.owner_id where l.id = any($1::int[])`,
    [ids]
  );
  for (const r of o.rows) owner[r.id] = { name: r.name, image: r.image };
  return { saved, rating, owner };
}

const one = async (row) => (await withPhotos([row]))[0];

const oops = (c) => c.json({ error: "Database is not answering." }, 503);

// Turns a failed check into one plain sentence, e.g. "name: too short".
const checked = (schema) =>
  zValidator("json", schema, (result, c) => {
    if (result.success) return;
    const issue = result.error.issues[0];
    const field = issue.path.join(".");
    return c.json({ error: field ? `${field}: ${issue.message}` : issue.message, field }, 400);
  });

// Who is asking? Returns the user, or null when nobody is signed in.
async function whoever(c) {
  const session = await auth.api.getSession({ headers: c.req.raw.headers });
  return session?.user ?? null;
}

/* ---------- read ---------- */

// Everyone sees published listings only. A pending one is invisible until it is checked.
listings.get("/api/listings", async (c) => {
  try {
    const { rows } = await db.query(`${SELECT} where ${LIVE} order by id`);
    return c.json(await withPhotos(rows));
  } catch {
    return oops(c);
  }
});

// An owner's own listings, at any status, so they can see what is still waiting.
// An admin also gets the places with no landowner (the ones taken from Google Maps): nobody
// else can edit those, and they need pins too.
listings.get("/api/listings/mine", async (c) => {
  try {
    const user = await whoever(c);
    if (!user) return c.json({ error: "Sign in first." }, 401);
    const orphans = user.role === "admin" ? " or owner_id is null" : "";
    const { rows } = await db.query(`${SELECT} where owner_id = $1${orphans} order by id`, [user.id]);
    return c.json(await withPhotos(rows));
  } catch {
    return oops(c);
  }
});

// The queue an admin works through. Oldest first, so nobody waits forever.
// This sits above the write routes because it must be declared before any /api/listings/:id
// route, or "pending" would be read as an id.
listings.get("/api/listings/pending", async (c) => {
  try {
    const user = await whoever(c);
    if (!user) return c.json({ error: "Sign in first." }, 401);
    if (user.role !== "admin") return c.json({ error: "Admins only." }, 403);
    const { rows } = await db.query(`${SELECT} where status = 'pending' order by id`);
    return c.json(await withPhotos(rows));
  } catch {
    return oops(c);
  }
});

/* ---------- write ---------- */

// Add a place. Only a landowner may. It starts as "pending" until it is checked, or as a
// "draft" that only its owner sees when the form asks for one.
listings.post("/api/listings", checked(NewListing), async (c) => {
  try {
    const user = await whoever(c);
    if (!user) return c.json({ error: "Sign in first." }, 401);
    if (user.role !== "owner" && user.role !== "admin") {
      return c.json({ error: "Only landowner accounts can add a place." }, 403);
    }

    const body = flat(c.req.valid("json"));
    const keys = Object.keys(COLUMN).filter((k) => body[k] !== undefined);
    const columns = keys.map((k) => COLUMN[k]);
    const values = keys.map((k) => body[k]);
    const holes = keys.map((_, i) => `$${i + 1}`);

    const { rows } = await db.query(
      `insert into listings (${columns.join(", ")}, owner_id, status)
            values (${holes.join(", ")}, $${keys.length + 1}, $${keys.length + 2})
         returning *`,
      [...values, user.id, body.draft ? "draft" : "pending"]
    );
    return c.json(await one(rows[0]), 201);
  } catch {
    return oops(c);
  }
});

// Approve a place, so students can see it. Admins only.
listings.post("/api/listings/:id/publish", async (c) => {
  try {
    const id = Number(c.req.param("id"));
    if (!Number.isInteger(id)) return c.json({ error: "Unknown listing." }, 404);

    const user = await whoever(c);
    if (!user) return c.json({ error: "Sign in first." }, 401);
    if (user.role !== "admin") return c.json({ error: "Admins only." }, 403);

    // already published: the update changes nothing and the row comes back the same,
    // so pressing the button twice is harmless
    const { rows } = await db.query(
      "update listings set status = 'published', review_note = null where id = $1 returning *",
      [id]
    );
    if (!rows.length) return c.json({ error: "Unknown listing." }, 404);
    return c.json(await one(rows[0]));
  } catch {
    return oops(c);
  }
});

// Send a waiting listing back to its owner, with the reason. Admins only. It becomes a draft
// again, off the queue, until the owner fixes it and submits it once more.
listings.post("/api/listings/:id/reject", checked(SendBack), async (c) => {
  try {
    const id = Number(c.req.param("id"));
    if (!Number.isInteger(id)) return c.json({ error: "Unknown listing." }, 404);

    const user = await whoever(c);
    if (!user) return c.json({ error: "Sign in first." }, 401);
    if (user.role !== "admin") return c.json({ error: "Admins only." }, 403);

    // only from the queue: a live listing is taken down another way, not "sent back"
    const { rows } = await db.query(
      `update listings set status = 'draft', review_note = $1
        where id = $2 and status = 'pending' returning *`,
      [c.req.valid("json").reason, id]
    );
    if (!rows.length) {
      const found = await db.query("select 1 from listings where id = $1", [id]);
      if (!found.rows.length) return c.json({ error: "Unknown listing." }, 404);
      return c.json({ error: "Only a listing waiting to be checked can be sent back." }, 409);
    }
    return c.json(await one(rows[0]));
  } catch {
    return oops(c);
  }
});

// The owner sends a draft to be checked. The reason it was sent back, if any, is cleared:
// the owner has answered it, and the admin judges the listing as it is now.
listings.post("/api/listings/:id/submit", async (c) => {
  try {
    const id = Number(c.req.param("id"));
    if (!Number.isInteger(id)) return c.json({ error: "Unknown listing." }, 404);

    const user = await whoever(c);
    if (!user) return c.json({ error: "Sign in first." }, 401);

    const found = await db.query("select owner_id, status from listings where id = $1", [id]);
    if (!found.rows.length) return c.json({ error: "Unknown listing." }, 404);
    if (found.rows[0].owner_id !== user.id) return c.json({ error: "This is not your listing." }, 403);
    if (found.rows[0].status !== "draft") {
      return c.json({ error: "Only a draft can be submitted. This one is already sent or live." }, 409);
    }

    const { rows } = await db.query(
      "update listings set status = 'pending', review_note = null where id = $1 returning *",
      [id]
    );
    return c.json(await one(rows[0]));
  } catch {
    return oops(c);
  }
});

/* ---------- photos ---------- */

// May this person put photos on this listing? Returns an error answer, or null when they may.
// Used by all three photo routes, so the rule is written once.
async function mayEditPhotos(c, id) {
  if (!Number.isInteger(id)) return c.json({ error: "Unknown listing." }, 404);
  const user = await whoever(c);
  if (!user) return c.json({ error: "Sign in first." }, 401);
  const found = await db.query("select owner_id from listings where id = $1", [id]);
  if (!found.rows.length) return c.json({ error: "Unknown listing." }, 404);
  if (user.role !== "admin" && found.rows[0].owner_id !== user.id) {
    return c.json({ error: "This is not your listing." }, 403);
  }
  return null;
}

const countPhotos = async (id) =>
  Number((await db.query("select count(*) c from listing_photos where listing_id = $1", [id])).rows[0].c);

// Permission to upload one photo, straight from the browser to Cloudinary.
// The folder is signed, so this permission cannot be used on any other listing.
listings.post("/api/listings/:id/photo-signature", async (c) => {
  try {
    const id = Number(c.req.param("id"));
    const no = await mayEditPhotos(c, id);
    if (no) return no;

    const keys = cloudinary();
    if (!keys) return c.json({ error: "Photos are not set up yet." }, 503);
    if ((await countPhotos(id)) >= MAX_PHOTOS) {
      return c.json({ error: `A listing can have ${MAX_PHOTOS} photos.` }, 409);
    }

    const timestamp = Math.round(Date.now() / 1000);
    const folder = folderFor(id);
    return c.json({
      cloudName: keys.cloudName,
      apiKey: keys.apiKey, // public: it travels with the upload anyway
      timestamp,
      folder,
      signature: sign({ folder, timestamp }, keys.apiSecret),
    });
  } catch {
    return oops(c);
  }
});

// Remember a photo Cloudinary has accepted. Nothing is saved until the answer Cloudinary
// signed is checked against our secret, so nobody can claim a file they did not upload.
listings.post("/api/listings/:id/photos", checked(NewPhoto), async (c) => {
  try {
    const id = Number(c.req.param("id"));
    const no = await mayEditPhotos(c, id);
    if (no) return no;

    const keys = cloudinary();
    if (!keys) return c.json({ error: "Photos are not set up yet." }, 503);

    const { publicId, version, signature, width, height, credit } = c.req.valid("json");
    // the file must sit in this listing's own folder, whatever the browser says
    if (!publicId.startsWith(folderFor(id) + "/")) {
      return c.json({ error: "That photo belongs to another listing.", field: "publicId" }, 400);
    }
    const mine = sign({ public_id: publicId, version }, keys.apiSecret);
    if (mine !== signature) {
      return c.json({ error: "Cloudinary did not sign that photo.", field: "signature" }, 400);
    }

    const count = await countPhotos(id);
    if (count >= MAX_PHOTOS) return c.json({ error: `A listing can have ${MAX_PHOTOS} photos.` }, 409);

    const { rows } = await db.query(
      `insert into listing_photos (listing_id, public_id, width, height, credit, position)
            values ($1, $2, $3, $4, $5, $6)
       on conflict (public_id) do nothing
         returning *`,
      [id, publicId, width, height, credit ?? null, count]
    );
    // the same photo twice: nothing was inserted, and that is not an error worth showing
    if (!rows.length) return c.json({ error: "That photo is already here." }, 409);
    return c.json(photoToApi(rows[0], keys.cloudName), 201);
  } catch {
    return oops(c);
  }
});

// Take a photo off a listing. The file stays at Cloudinary; only the link goes.
listings.delete("/api/listings/:id/photos/:photoId", async (c) => {
  try {
    const id = Number(c.req.param("id"));
    const photoId = Number(c.req.param("photoId"));
    const no = await mayEditPhotos(c, id);
    if (no) return no;
    if (!Number.isInteger(photoId)) return c.json({ error: "Unknown photo." }, 404);

    const gone = await db.query(
      "delete from listing_photos where id = $1 and listing_id = $2 returning public_id",
      [photoId, id]
    );
    if (!gone.rowCount) return c.json({ error: "Unknown photo." }, 404);
    // The row goes first, so the photo leaves the page even if Cloudinary is slow or down.
    // A file left behind that way is caught by scripts/sweep-photos.js.
    const fileGone = await destroyPhoto(gone.rows[0].public_id);
    if (!fileGone) console.warn(`photo file not deleted at Cloudinary: ${gone.rows[0].public_id}`);
    return c.json({ ok: true });
  } catch {
    return oops(c);
  }
});

// Delete a place for good. Only the person who added it, or an admin.
// The database takes everything tied to it in the same moment (ON DELETE CASCADE): its photos'
// rows, its chats with students (offers and tenant group included), its reports and saved
// walks. The page asks "are you sure" first and says so.
listings.delete("/api/listings/:id", async (c) => {
  try {
    const id = Number(c.req.param("id"));
    if (!Number.isInteger(id)) return c.json({ error: "Unknown listing." }, 404);
    const user = await whoever(c);
    if (!user) return c.json({ error: "Sign in first." }, 401);

    const found = await db.query("select owner_id from listings where id = $1", [id]);
    if (!found.rows.length) return c.json({ error: "Unknown listing." }, 404);
    if (user.role !== "admin" && found.rows[0].owner_id !== user.id) {
      return c.json({ error: "This is not your listing." }, 403);
    }

    // the files' names, read before the rows that hold them are gone
    const files = await db.query(
      `select public_id, 'upload' as type from listing_photos where listing_id = $1
       union all
       select m.data->>'publicId', 'authenticated' from messages m join threads t on t.id = m.thread_id
        where t.listing_id = $1 and m.kind = 'photo' and m.data ? 'publicId'`, // an expired photo has no file left
      [id]
    );
    await db.query("delete from listings where id = $1", [id]);

    // The rows went first, so the place is gone even if Cloudinary is slow or down. A file
    // left behind that way is caught by scripts/sweep-photos.js.
    for (const f of files.rows) {
      if (!(await destroyPhoto(f.public_id, f.type))) console.warn(`photo file not deleted at Cloudinary: ${f.public_id}`);
    }
    return c.json({ ok: true });
  } catch {
    return oops(c);
  }
});

// Change a place. Only the person who added it, or an admin.
listings.patch("/api/listings/:id", checked(ListingEdit), async (c) => {
  try {
    const id = Number(c.req.param("id"));
    if (!Number.isInteger(id)) return c.json({ error: "Unknown listing." }, 404);

    const user = await whoever(c);
    if (!user) return c.json({ error: "Sign in first." }, 401);

    const found = await db.query("select owner_id, status from listings where id = $1", [id]);
    if (!found.rows.length) return c.json({ error: "Unknown listing." }, 404);

    const isAdmin = user.role === "admin";
    // owner_id is null on the places taken from Google Maps: only an admin edits those
    if (!isAdmin && found.rows[0].owner_id !== user.id) {
      return c.json({ error: "This is not your listing." }, 403);
    }

    const body = flat(c.req.valid("json"));
    const keys = Object.keys(COLUMN).filter((k) => body[k] !== undefined);
    const sets = keys.map((k, i) => `${COLUMN[k]} = $${i + 1}`);
    // An owner's edit goes back for checking; an admin's does not. A draft stays a draft:
    // nobody checks it until the owner submits it.
    if (!isAdmin && found.rows[0].status !== "draft") sets.push("status = 'pending'");

    const { rows } = await db.query(
      `update listings set ${sets.join(", ")} where id = $${keys.length + 1} returning *`,
      [...keys.map((k) => body[k]), id]
    );
    return c.json(await one(rows[0]));
  } catch {
    return oops(c);
  }
});
