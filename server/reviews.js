import { Hono } from "hono";
import { zValidator } from "@hono/zod-validator";
import { db } from "./db.js";
import { auth } from "./auth.js";
import { NewReview, ReviewReply } from "./schemas.js";
import { LIVE, VISIBLE_REVIEW } from "./listings.js";

// Tenant reviews and saved rooms (014_reviews_and_saves.sql).
// The promise each route keeps is in docs/api.md, under "Reviews" and "Saved rooms".
// Reporting a review lives with the other reports, in reports.js.
export const reviews = new Hono();

const oops = (c) => c.json({ error: "Database is not answering." }, 503);

const checked = (schema) =>
  zValidator("json", schema, (result, c) => {
    if (result.success) return;
    const issue = result.error.issues[0];
    const field = issue.path.join(".");
    return c.json({ error: field ? `${field}: ${issue.message}` : issue.message, field }, 400);
  });

async function whoever(c) {
  const session = await auth.api.getSession({ headers: c.req.raw.headers });
  return session?.user ?? null;
}

const TOPICS = ["water", "noise", "landlord", "walk"];

// The listing, if the public can see it: { owner_id } or null
async function liveListing(id) {
  const { rows } = await db.query(`select owner_id from listings where id = $1 and ${LIVE}`, [id]);
  return rows[0] ?? null;
}

// The rule that makes these reviews worth reading: only a student whose deal on this place
// was agreed in a DormNamo chat. The landowner accepted that offer, so they know the person.
async function isTenant(listingId, userId) {
  const { rows } = await db.query(
    `select 1 from threads t
       join thread_members m on m.thread_id = t.id and m.user_id = $2 and m.role = 'student'
      where t.listing_id = $1 and t.kind = 'dm' and t.status = 'agreed'`,
    [listingId, userId]
  );
  return rows.length > 0;
}

// One review as the page sees it. First name only: enough to tell reviews apart, and no
// full name of a student ends up public.
function reviewToApi(r, userId) {
  const firstName = (r.author_name ?? "").trim().split(/\s+/)[0] || "A tenant";
  return {
    id: r.id,
    author: firstName,
    overall: r.overall,
    water: r.water,
    noise: r.noise,
    landlord: r.landlord,
    walk: r.walk,
    body: r.body,
    at: r.created_at,
    // "edited" only for a real change, not the second it took to save
    editedAt: r.updated_at - r.created_at > 60000 ? r.updated_at : null,
    reply: r.reply ? { body: r.reply, at: r.replied_at } : null,
    mine: r.author_id === userId,
    // only ever sent to its own author: everyone else never gets a removed review at all
    removed: r.removed_reason ?? null,
  };
}

/* ---------- reading ---------- */

// The reviews of a live place, newest first, with the averages, and what the asker may do.
reviews.get("/api/listings/:id/reviews", async (c) => {
  const id = Number(c.req.param("id"));
  if (!Number.isInteger(id)) return c.json({ error: "Unknown listing." }, 404);
  try {
    const listing = await liveListing(id);
    if (!listing) return c.json({ error: "Unknown listing." }, 404);
    const user = await whoever(c);
    const me = user?.id ?? null;

    // what the public sees, plus the asker's own review even if it was taken down
    const { rows } = await db.query(
      `select r.*, u.name as author_name, (${VISIBLE_REVIEW}) as visible
         from reviews r join "user" u on u.id = r.author_id
        where r.listing_id = $1 and ((${VISIBLE_REVIEW}) or r.author_id = $2)
        order by r.created_at desc`,
      [id, me]
    );

    // averages over the reviews everyone can see; a topic counts only where it was rated
    const shown = rows.filter((r) => r.visible);
    const avg = (vals) => (vals.length ? Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 10) / 10 : null);
    const topics = {};
    for (const t of TOPICS) {
      const vals = shown.map((r) => r[t]).filter((v) => v != null);
      topics[t] = { avg: avg(vals), count: vals.length };
    }

    const mine = rows.find((r) => r.author_id === me) ?? null;
    return c.json({
      summary: { count: shown.length, overall: avg(shown.map((r) => r.overall)), topics },
      reviews: rows.map((r) => reviewToApi(r, me)),
      // a tenant may write one, or change theirs; a taken-down one must be deleted first
      canReview: Boolean(user) && !mine?.removed_reason && (await isTenant(id, me)),
      canReply: Boolean(user) && listing.owner_id === me,
    });
  } catch {
    return oops(c);
  }
});

/* ---------- writing ---------- */

// Write a review, or change your own. One per student per place.
reviews.post("/api/listings/:id/reviews", checked(NewReview), async (c) => {
  const id = Number(c.req.param("id"));
  if (!Number.isInteger(id)) return c.json({ error: "Unknown listing." }, 404);
  const user = await whoever(c);
  if (!user) return c.json({ error: "Sign in first." }, 401);
  try {
    const listing = await liveListing(id);
    if (!listing) return c.json({ error: "Unknown listing." }, 404);
    if (!(await isTenant(id, user.id))) {
      return c.json({ error: "Only a student who agreed a deal on this place in DormNamo can review it." }, 403);
    }
    const v = c.req.valid("json");
    const before = await db.query("select removed_reason from reviews where listing_id = $1 and author_id = $2", [
      id,
      user.id,
    ]);
    if (before.rows[0]?.removed_reason) {
      return c.json({ error: "Your review was taken down. Delete it first if you want to write a new one." }, 409);
    }
    const { rows } = await db.query(
      `insert into reviews (listing_id, author_id, overall, water, noise, landlord, walk, body)
       values ($1, $2, $3, $4, $5, $6, $7, $8)
       on conflict (listing_id, author_id) do update
         set overall = excluded.overall, water = excluded.water, noise = excluded.noise,
             landlord = excluded.landlord, walk = excluded.walk, body = excluded.body, updated_at = now()
       returning *`,
      [id, user.id, v.overall, v.water ?? null, v.noise ?? null, v.landlord ?? null, v.walk ?? null, v.body]
    );
    const r = { ...rows[0], author_name: user.name };
    return c.json(reviewToApi(r, user.id), before.rows.length ? 200 : 201);
  } catch {
    return oops(c);
  }
});

// Delete your own review (also the way out of a taken-down one)
reviews.delete("/api/reviews/:id", async (c) => {
  const id = Number(c.req.param("id"));
  if (!Number.isInteger(id)) return c.json({ error: "Unknown review." }, 404);
  const user = await whoever(c);
  if (!user) return c.json({ error: "Sign in first." }, 401);
  try {
    const gone = await db.query("delete from reviews where id = $1 and author_id = $2", [id, user.id]);
    if (!gone.rowCount) return c.json({ error: "Unknown review." }, 404);
    return c.json({ ok: true });
  } catch {
    return oops(c);
  }
});

// The landowner's reply: posting again replaces it. Only on a review the public can see.
async function replyTarget(c, id) {
  if (!Number.isInteger(id)) return [null, c.json({ error: "Unknown review." }, 404)];
  const user = await whoever(c);
  if (!user) return [null, c.json({ error: "Sign in first." }, 401)];
  const { rows } = await db.query(
    `select listings.owner_id from reviews r join listings on listings.id = r.listing_id
      where r.id = $1 and ${VISIBLE_REVIEW} and ${LIVE}`,
    [id]
  );
  if (!rows.length) return [null, c.json({ error: "Unknown review." }, 404)];
  if (rows[0].owner_id !== user.id) return [null, c.json({ error: "Only the landowner can reply." }, 403)];
  return [user, null];
}

reviews.put("/api/reviews/:id/reply", checked(ReviewReply), async (c) => {
  const id = Number(c.req.param("id"));
  try {
    const [, denied] = await replyTarget(c, id);
    if (denied) return denied;
    const { rows } = await db.query(
      "update reviews set reply = $1, replied_at = now() where id = $2 returning reply, replied_at",
      [c.req.valid("json").reply, id]
    );
    return c.json({ body: rows[0].reply, at: rows[0].replied_at });
  } catch {
    return oops(c);
  }
});

reviews.delete("/api/reviews/:id/reply", async (c) => {
  const id = Number(c.req.param("id"));
  try {
    const [, denied] = await replyTarget(c, id);
    if (denied) return denied;
    await db.query("update reviews set reply = null, replied_at = null where id = $1", [id]);
    return c.json({ ok: true });
  } catch {
    return oops(c);
  }
});

/* ---------- saved rooms ---------- */

// A student's hearts, stored so they follow them to another device and can be counted.
// Only students: "Saved by students" counts students. Anyone else keeps hearts in the browser.
async function studentOnly(c) {
  const user = await whoever(c);
  if (!user) return [null, c.json({ error: "Sign in first." }, 401)];
  if (user.role !== "student") return [null, c.json({ error: "Only students' saves are stored." }, 403)];
  return [user, null];
}

// The ids of my saved places (any status: a place that went offline stays saved, unseen)
reviews.get("/api/saved", async (c) => {
  try {
    const [user, denied] = await studentOnly(c);
    if (denied) return denied;
    const { rows } = await db.query("select listing_id from saves where user_id = $1 order by created_at", [user.id]);
    return c.json(rows.map((r) => r.listing_id));
  } catch {
    return oops(c);
  }
});

reviews.put("/api/saved/:id", async (c) => {
  const id = Number(c.req.param("id"));
  if (!Number.isInteger(id)) return c.json({ error: "Unknown listing." }, 404);
  try {
    const [user, denied] = await studentOnly(c);
    if (denied) return denied;
    if (!(await liveListing(id))) return c.json({ error: "Unknown listing." }, 404);
    await db.query("insert into saves (user_id, listing_id) values ($1, $2) on conflict do nothing", [user.id, id]);
    return c.json({ saved: true });
  } catch {
    return oops(c);
  }
});

reviews.delete("/api/saved/:id", async (c) => {
  const id = Number(c.req.param("id"));
  if (!Number.isInteger(id)) return c.json({ error: "Unknown listing." }, 404);
  try {
    const [user, denied] = await studentOnly(c);
    if (denied) return denied;
    await db.query("delete from saves where user_id = $1 and listing_id = $2", [user.id, id]);
    return c.json({ saved: false });
  } catch {
    return oops(c);
  }
});
