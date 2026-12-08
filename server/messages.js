import { Hono } from "hono";
import { zValidator } from "@hono/zod-validator";
import { db } from "./db.js";
import { auth } from "./auth.js";
import { Interest, NewMessage } from "./schemas.js";
import { photosByListing } from "./photos.js";

// Messages, phase 1: a student and a landowner chatting about one listing.
// The promise each route keeps is in docs/api.md, under "Messages".
// Every route checks that the person asking is in the chat: a thread id alone opens nothing.
export const messages = new Hono();

const SEND_LIMIT = 60; // messages an hour per person: plenty to chat, too few to flood someone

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

// Is this person in this chat? Returns their membership row, or null.
async function memberOf(threadId, userId) {
  const { rows } = await db.query("select role from thread_members where thread_id = $1 and user_id = $2", [
    threadId,
    userId,
  ]);
  return rows[0] ?? null;
}

// Too many messages in the last hour? Checked before every send.
async function overLimit(userId) {
  const { rows } = await db.query(
    "select count(*)::int n from messages where sender_id = $1 and created_at > now() - interval '1 hour'",
    [userId]
  );
  return rows[0].n >= SEND_LIMIT;
}

const tooMany = (c) => c.json({ error: "That is a lot of messages in one hour. Wait a little, then try again." }, 429);

// One message as the page sees it. `mine` saves the page comparing ids.
function messageToApi(m, userId) {
  return {
    id: m.id,
    kind: m.kind,
    body: m.body,
    data: m.data,
    mine: m.sender_id === userId,
    senderName: m.sender_name ?? null,
    at: m.created_at,
  };
}

// Adds a message and moves the chat to the top of both people's lists. One transaction, so a
// message never lands without the bump, or the other way round.
async function post(threadId, senderId, kind, body = "", data = {}, client = db) {
  const { rows } = await client.query(
    `insert into messages (thread_id, sender_id, kind, body, data) values ($1, $2, $3, $4, $5)
     returning *, (select name from "user" where id = $2) as sender_name`,
    [threadId, senderId, kind, body, data]
  );
  await client.query("update threads set updated_at = now() where id = $1", [threadId]);
  // your own message is read by you: it must never count as unread on your side
  await client.query("update thread_members set last_read_at = now() where thread_id = $1 and user_id = $2", [
    threadId,
    senderId,
  ]);
  return rows[0];
}

/* ---------- "I'm interested · Message" ---------- */

// Opens the chat with a place's landowner, or reopens it. A new chat starts with the interest
// card naming the place; asking again only adds the note, if there is one.
messages.post("/api/listings/:id/interest", checked(Interest), async (c) => {
  const id = Number(c.req.param("id"));
  if (!Number.isInteger(id)) return c.json({ error: "Unknown listing." }, 404);
  const user = await whoever(c);
  if (!user) return c.json({ error: "Sign in first." }, 401);

  const client = await db.connect();
  try {
    const found = await client.query("select owner_id, status, name from listings where id = $1", [id]);
    const listing = found.rows[0];
    if (!listing || listing.status !== "published") return c.json({ error: "Unknown listing." }, 404);
    // the places taken from Google Maps have nobody to answer
    if (!listing.owner_id) return c.json({ error: "This place has no landowner on DormNamo yet." }, 409);
    if (listing.owner_id === user.id) return c.json({ error: "This is your own listing." }, 409);
    if (await overLimit(user.id)) return tooMany(c);

    const note = c.req.valid("json").note?.trim() ?? "";

    await client.query("begin");
    const key = await client.query("select thread_id from dm_keys where listing_id = $1 and student_id = $2", [
      id,
      user.id,
    ]);
    let threadId = key.rows[0]?.thread_id;
    const isNew = !threadId;
    if (isNew) {
      const made = await client.query("insert into threads (kind, listing_id, status) values ('dm', $1, 'inquiry') returning id", [
        id,
      ]);
      threadId = made.rows[0].id;
      await client.query("insert into dm_keys (listing_id, student_id, thread_id) values ($1, $2, $3)", [
        id,
        user.id,
        threadId,
      ]);
      await client.query(
        `insert into thread_members (thread_id, user_id, role) values ($1, $2, 'student'), ($1, $3, 'owner')`,
        [threadId, user.id, listing.owner_id]
      );
      // the landowner has read nothing yet: their clock starts before the first message
      await client.query(
        "update thread_members set last_read_at = '-infinity' where thread_id = $1 and user_id = $2",
        [threadId, listing.owner_id]
      );
      await post(threadId, user.id, "interest", note, { listingId: id, name: listing.name }, client);
    } else if (note) {
      await post(threadId, user.id, "text", note, {}, client);
    }
    await client.query("commit");
    return c.json({ threadId, isNew }, isNew ? 201 : 200);
  } catch {
    await client.query("rollback").catch(() => {});
    return oops(c);
  } finally {
    client.release();
  }
});

/* ---------- the list ---------- */

// Every chat I am in, newest first, with what the list row needs: the place, the other person,
// the last message and how many are unread.
messages.get("/api/threads", async (c) => {
  const user = await whoever(c);
  if (!user) return c.json({ error: "Sign in first." }, 401);
  try {
    const { rows } = await db.query(
      `select t.id, t.kind, t.status, t.updated_at, me.role as my_role,
              l.id as listing_id, l.name as listing_name, l.rent, l.area, l.type,
              other.name as other_name, other_m.role as other_role,
              last.kind as last_kind, last.body as last_body, last.sender_id as last_sender,
              last.created_at as last_at,
              (select count(*)::int from messages m
                 where m.thread_id = t.id and m.created_at > me.last_read_at
                   and m.sender_id is distinct from $1) as unread
         from thread_members me
         join threads t on t.id = me.thread_id
         join listings l on l.id = t.listing_id
         left join thread_members other_m on other_m.thread_id = t.id and other_m.user_id <> $1
         left join "user" other on other.id = other_m.user_id
         left join lateral (select kind, body, sender_id, created_at from messages
                             where thread_id = t.id order by id desc limit 1) last on true
        where me.user_id = $1
        order by t.updated_at desc`,
      [user.id]
    );
    const photos = await photosByListing([...new Set(rows.map((r) => r.listing_id))]);
    return c.json(
      rows.map((r) => ({
        id: r.id,
        kind: r.kind,
        status: r.status,
        myRole: r.my_role,
        updatedAt: r.updated_at,
        unread: r.unread,
        // first name only: the list is a glance, and nobody's email ever reaches the page
        other: r.other_name ? { name: r.other_name, role: r.other_role } : null,
        listing: {
          id: r.listing_id,
          name: r.listing_name,
          rent: r.rent,
          area: r.area,
          type: r.type,
          photo: photos[r.listing_id]?.[0]?.url ?? null,
        },
        last: r.last_kind ? { kind: r.last_kind, body: r.last_body, mine: r.last_sender === user.id, at: r.last_at } : null,
      }))
    );
  } catch {
    return oops(c);
  }
});

/* ---------- one chat ---------- */

// The messages of one chat. `?after=<id>` returns only newer ones, which is how the open chat
// checks for replies every few seconds without fetching everything again.
// Reading marks the chat read for this person.
messages.get("/api/threads/:id/messages", async (c) => {
  const id = Number(c.req.param("id"));
  if (!Number.isInteger(id)) return c.json({ error: "Unknown conversation." }, 404);
  const user = await whoever(c);
  if (!user) return c.json({ error: "Sign in first." }, 401);
  try {
    // not a member and no such chat answer the same, so ids cannot be probed
    if (!(await memberOf(id, user.id))) return c.json({ error: "Unknown conversation." }, 404);
    const after = Number(c.req.query("after") ?? 0) || 0;
    const { rows } = await db.query(
      `select m.*, u.name as sender_name from messages m left join "user" u on u.id = m.sender_id
        where m.thread_id = $1 and m.id > $2 order by m.id limit 500`,
      [id, after]
    );
    await db.query("update thread_members set last_read_at = now() where thread_id = $1 and user_id = $2", [
      id,
      user.id,
    ]);
    return c.json(rows.map((m) => messageToApi(m, user.id)));
  } catch {
    return oops(c);
  }
});

// Send a text message into a chat I am in.
messages.post("/api/threads/:id/messages", checked(NewMessage), async (c) => {
  const id = Number(c.req.param("id"));
  if (!Number.isInteger(id)) return c.json({ error: "Unknown conversation." }, 404);
  const user = await whoever(c);
  if (!user) return c.json({ error: "Sign in first." }, 401);

  const client = await db.connect();
  try {
    if (!(await memberOf(id, user.id))) return c.json({ error: "Unknown conversation." }, 404);
    if (await overLimit(user.id)) return tooMany(c);
    await client.query("begin");
    const m = await post(id, user.id, "text", c.req.valid("json").body.trim(), {}, client);
    await client.query("commit");
    return c.json(messageToApi(m, user.id), 201);
  } catch {
    await client.query("rollback").catch(() => {});
    return oops(c);
  } finally {
    client.release();
  }
});
