import { Hono } from "hono";
import { zValidator } from "@hono/zod-validator";
import { db } from "./db.js";
import { auth } from "./auth.js";
import { ListingEdit, NewListing } from "./schemas.js";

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
};

const SELECT = `select id, name, area, type, distance_km, rent, rating, rating_count,
                       contact, amenities, school, description, maps_url, owner_id, status
                  from listings`;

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
    status: r.status,
  };
}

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
    const { rows } = await db.query(`${SELECT} where status = 'published' order by id`);
    return c.json(rows.map(toApi));
  } catch {
    return oops(c);
  }
});

// An owner's own listings, at any status, so they can see what is still waiting.
listings.get("/api/listings/mine", async (c) => {
  try {
    const user = await whoever(c);
    if (!user) return c.json({ error: "Sign in first." }, 401);
    const { rows } = await db.query(`${SELECT} where owner_id = $1 order by id`, [user.id]);
    return c.json(rows.map(toApi));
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
    return c.json(rows.map(toApi));
  } catch {
    return oops(c);
  }
});

/* ---------- write ---------- */

// Add a place. Only a landowner may, and it starts as "pending" until it is checked.
listings.post("/api/listings", checked(NewListing), async (c) => {
  try {
    const user = await whoever(c);
    if (!user) return c.json({ error: "Sign in first." }, 401);
    if (user.role !== "owner" && user.role !== "admin") {
      return c.json({ error: "Only landowner accounts can add a place." }, 403);
    }

    const body = c.req.valid("json");
    const keys = Object.keys(COLUMN).filter((k) => body[k] !== undefined);
    const columns = keys.map((k) => COLUMN[k]);
    const values = keys.map((k) => body[k]);
    const holes = keys.map((_, i) => `$${i + 1}`);

    const { rows } = await db.query(
      `insert into listings (${columns.join(", ")}, owner_id, status)
            values (${holes.join(", ")}, $${keys.length + 1}, 'pending')
         returning *`,
      [...values, user.id]
    );
    return c.json(toApi(rows[0]), 201);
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
      "update listings set status = 'published' where id = $1 returning *",
      [id]
    );
    if (!rows.length) return c.json({ error: "Unknown listing." }, 404);
    return c.json(toApi(rows[0]));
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

    const found = await db.query("select owner_id from listings where id = $1", [id]);
    if (!found.rows.length) return c.json({ error: "Unknown listing." }, 404);

    const isAdmin = user.role === "admin";
    // owner_id is null on the places taken from Google Maps: only an admin edits those
    if (!isAdmin && found.rows[0].owner_id !== user.id) {
      return c.json({ error: "This is not your listing." }, 403);
    }

    const body = c.req.valid("json");
    const keys = Object.keys(COLUMN).filter((k) => body[k] !== undefined);
    const sets = keys.map((k, i) => `${COLUMN[k]} = $${i + 1}`);
    // an owner's edit goes back for checking; an admin's does not
    if (!isAdmin) sets.push("status = 'pending'");

    const { rows } = await db.query(
      `update listings set ${sets.join(", ")} where id = $${keys.length + 1} returning *`,
      [...keys.map((k) => body[k]), id]
    );
    return c.json(toApi(rows[0]));
  } catch {
    return oops(c);
  }
});
