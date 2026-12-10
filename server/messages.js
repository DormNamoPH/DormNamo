import { Hono } from "hono";
import { zValidator } from "@hono/zod-validator";
import { db } from "./db.js";
import { auth } from "./auth.js";
import { Interest, NewChatPhoto, NewMessage, NewOffer, OfferAction } from "./schemas.js";
import { CHAT_INCOMING, chatFolderFor, chatPhotoToApi, cloudinary, photosByListing, sign } from "./photos.js";
import { LIVE } from "./listings.js";

// Messages: a student and a landowner chatting about one listing (phase 1), making offers on it
// (phase 2), the place's tenant group, which a student joins by agreeing a deal (phase 3), and
// photos (phase 4).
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

// Is this person in this chat? Returns their membership row ({ role, joined_at }), or null.
async function memberOf(threadId, userId) {
  const { rows } = await db.query(
    "select role, joined_at from thread_members where thread_id = $1 and user_id = $2",
    [threadId, userId]
  );
  return rows[0] ?? null;
}

// Why a direct chat is read-only for this person, or null when it is open:
// "suspended": an admin suspended the other person; "blocked": I blocked them; "closed": they
// blocked me. The last never says "blocked", so nobody is told who blocked them.
// Nothing new goes either way and no deal is made. Cancelling an agreed deal is still allowed,
// so a student can get out of one. A group chat is never closed this way.
const CLOSED = {
  suspended: "This account is suspended, so the conversation is closed.",
  blocked: "You blocked this person. Unblock them to write here again.",
  closed: "This conversation is closed.",
};
const whyClosed = (r) => (r.suspended ? "suspended" : r.i_blocked ? "blocked" : r.they_blocked ? "closed" : null);

// The SQL for those three, about the user `u` seen by the person `$me`
const CLOSED_SQL = (me) => `u.suspended_at is not null as suspended,
  exists (select 1 from blocks where blocker_id = ${me} and blocked_id = u.id) as i_blocked,
  exists (select 1 from blocks where blocker_id = u.id and blocked_id = ${me}) as they_blocked`;

async function closedFor(threadId, userId) {
  const { rows } = await db.query(
    `select ${CLOSED_SQL("$2")} from threads t
       join thread_members m on m.thread_id = t.id and m.user_id <> $2
       join "user" u on u.id = m.user_id
      where t.id = $1 and t.kind = 'dm'`,
    [threadId, userId]
  );
  return rows[0] ? whyClosed(rows[0]) : null;
}
const closed = (c, why) => c.json({ error: CLOSED[why] }, 409);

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
    // a photo's file name never leaves the server: the page gets addresses signed for it
    data: m.kind === "photo" ? chatPhotoToApi(m.data) : m.data,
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
    // only a listing the public can see: not a draft, and not a suspended owner's
    const found = await client.query(`select owner_id, name from listings where id = $1 and ${LIVE}`, [id]);
    const listing = found.rows[0];
    if (!listing) return c.json({ error: "Unknown listing." }, 404);
    // the places taken from Google Maps have nobody to answer
    if (!listing.owner_id) return c.json({ error: "This place has no landowner on DormNamo yet." }, 409);
    if (listing.owner_id === user.id) return c.json({ error: "This is your own listing." }, 409);
    if (await overLimit(user.id)) return tooMany(c);

    const note = c.req.valid("json").note?.trim() ?? "";

    // A block either way: an old chat still opens (read-only), but nothing new starts or is sent.
    // The words are the same whoever blocked whom.
    const blocked = await client.query(
      `select (select thread_id from dm_keys where listing_id = $3 and student_id = $1) as thread_id
         from blocks where (blocker_id = $1 and blocked_id = $2) or (blocker_id = $2 and blocked_id = $1) limit 1`,
      [user.id, listing.owner_id, id]
    );
    if (blocked.rows.length) {
      const old = blocked.rows[0].thread_id;
      if (old && !note) return c.json({ threadId: old, isNew: false });
      return c.json({ error: "You can't message this landowner." }, 409);
    }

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
              other.name as other_name, other.role as other_role, other.image as other_image,
              other.suspended, other.i_blocked, other.they_blocked,
              -- a group: everyone in it, landowner first
              case when t.kind = 'group' then
                (select json_agg(json_build_object('name', u.name, 'role', gm.role, 'image', u.image) order by gm.role = 'owner' desc, u.name)
                   from thread_members gm join "user" u on u.id = gm.user_id where gm.thread_id = t.id)
              end as members,
              -- a direct chat: the place's group, when I am in it (the deal was agreed)
              case when t.kind = 'dm' then
                (select g.id from threads g join thread_members gm on gm.thread_id = g.id and gm.user_id = $1
                  where g.kind = 'group' and g.listing_id = t.listing_id)
              end as group_id,
              last.kind as last_kind, last.body as last_body, last.data as last_data,
              last.sender_id as last_sender, last.sender_name as last_sender_name, last.created_at as last_at,
              (select count(*)::int from messages m
                 where m.thread_id = t.id and m.created_at > me.last_read_at
                   and m.created_at >= coalesce(me.joined_at, '-infinity')
                   and m.sender_id is distinct from $1) as unread
         from thread_members me
         join threads t on t.id = me.thread_id
         join listings l on l.id = t.listing_id
         -- the other person of a direct chat; a group has many, so none here
         left join lateral (select u.name, u.image, om.role, ${CLOSED_SQL("$1")}
                              from thread_members om join "user" u on u.id = om.user_id
                             where om.thread_id = t.id and om.user_id <> $1 and t.kind = 'dm' limit 1) other on true
         -- the newest message this person may see: a group from when they joined
         left join lateral (select kind, body, data, sender_id, created_at,
                                   (select name from "user" where id = sender_id) as sender_name
                              from messages
                             where thread_id = t.id and created_at >= coalesce(me.joined_at, '-infinity')
                             order by id desc limit 1) last on true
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
        other: r.other_name ? { name: r.other_name, role: r.other_role, image: r.other_image } : null,
        // a direct chat: why it is read-only, or null (see closedFor)
        closed: r.other_name ? whyClosed(r) : null,
        members: r.members ?? null, // a group only: [{ name, role, image }]
        groupId: r.group_id ?? null, // a direct chat only: its place's group, once agreed
        listing: {
          id: r.listing_id,
          name: r.listing_name,
          rent: r.rent,
          area: r.area,
          type: r.type,
          photo: photos[r.listing_id]?.[0]?.url ?? null,
        },
        last: r.last_kind
          ? {
              kind: r.last_kind,
              body: r.last_body,
              data: r.last_kind === "photo" ? {} : r.last_data, // the preview only says "Photo"
              mine: r.last_sender === user.id,
              senderName: r.last_sender_name, // a group's preview says who
              at: r.last_at,
            }
          : null,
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
    const me = await memberOf(id, user.id);
    if (!me) return c.json({ error: "Unknown conversation." }, 404);
    const after = Number(c.req.query("after") ?? 0) || 0;
    // a tenant who joined a group later sees it from the day they joined
    const { rows } = await db.query(
      `select m.*, u.name as sender_name from messages m left join "user" u on u.id = m.sender_id
        where m.thread_id = $1 and m.id > $2 and m.created_at >= coalesce($3::timestamptz, '-infinity')
        order by m.id limit 500`,
      [id, after, me.joined_at]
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
    const shut = await closedFor(id, user.id);
    if (shut) return closed(c, shut);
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

/* ---------- photos (phase 4) ---------- */

// A photo goes from the browser straight to Cloudinary, as a listing's does (docs/api.md,
// "Photos"), but into the chat's own folder and as "authenticated", so it is private (see
// photos.js). Then the browser tells us what was uploaded, and we post it as a message.
// Both steps check the same things a text message does.
async function mayPostPhoto(c, id, user) {
  if (!(await memberOf(id, user.id))) return c.json({ error: "Unknown conversation." }, 404);
  const shut = await closedFor(id, user.id);
  if (shut) return closed(c, shut);
  if (await overLimit(user.id)) return tooMany(c);
  return null;
}

// Permission to upload one photo into this chat's folder.
messages.post("/api/threads/:id/photo-signature", async (c) => {
  const id = Number(c.req.param("id"));
  if (!Number.isInteger(id)) return c.json({ error: "Unknown conversation." }, 404);
  const user = await whoever(c);
  if (!user) return c.json({ error: "Sign in first." }, 401);
  try {
    const no = await mayPostPhoto(c, id, user);
    if (no) return no;
    const keys = cloudinary();
    if (!keys) return c.json({ error: "Photos are not set up yet." }, 503);

    const timestamp = Math.round(Date.now() / 1000);
    const folder = chatFolderFor(id);
    const type = "authenticated";
    const transformation = CHAT_INCOMING; // signed, so the browser cannot leave it out
    return c.json({
      cloudName: keys.cloudName,
      apiKey: keys.apiKey, // public: it travels with the upload anyway
      timestamp,
      folder,
      type,
      transformation,
      signature: sign({ folder, timestamp, transformation, type }, keys.apiSecret),
    });
  } catch {
    return oops(c);
  }
});

// Post a photo Cloudinary has accepted. Answers with the message, like sending text.
messages.post("/api/threads/:id/photos", checked(NewChatPhoto), async (c) => {
  const id = Number(c.req.param("id"));
  if (!Number.isInteger(id)) return c.json({ error: "Unknown conversation." }, 404);
  const user = await whoever(c);
  if (!user) return c.json({ error: "Sign in first." }, 401);
  const keys = cloudinary();
  if (!keys) return c.json({ error: "Photos are not set up yet." }, 503);
  const { publicId, version, signature, width, height } = c.req.valid("json");
  // the file must sit in this chat's own folder, whatever the browser says
  if (!publicId.startsWith(chatFolderFor(id) + "/")) {
    return c.json({ error: "That photo belongs to another conversation.", field: "publicId" }, 400);
  }
  // Cloudinary signed its answer with our secret, so nobody can post a file they did not upload
  if (sign({ public_id: publicId, version }, keys.apiSecret) !== signature) {
    return c.json({ error: "Cloudinary did not sign that photo.", field: "signature" }, 400);
  }

  const client = await db.connect();
  try {
    const no = await mayPostPhoto(c, id, user);
    if (no) return no;
    const twice = await client.query(
      "select 1 from messages where thread_id = $1 and kind = 'photo' and data->>'publicId' = $2",
      [id, publicId]
    );
    if (twice.rowCount) return c.json({ error: "That photo is already in this chat." }, 409);
    await client.query("begin");
    const m = await post(id, user.id, "photo", "", { publicId, width, height }, client);
    await client.query("commit");
    return c.json(messageToApi(m, user.id), 201);
  } catch {
    await client.query("rollback").catch(() => {});
    return oops(c);
  } finally {
    client.release();
  }
});

/* ---------- offers (phase 2) ---------- */

// An offer is a message of kind "offer" whose `data` holds { rent, moveIn, status, replaces }.
// Its status starts "open" and changes once: "accepted", "declined", "withdrawn", or "replaced"
// when a newer offer comes in. Every change also posts a "system" line carrying { offerId,
// outcome }, so a chat that only fetches new messages still learns of it.
// Either side may make an offer (the second one is a counter-offer); only the other side may
// accept or decline it. One acceptance agrees the deal, and then no more offers are made.

const peso = (n) => "\u20b1" + n.toLocaleString("en-PH");
// "Jan 4, 2027", read as a calendar day: no time zone can move it to the day before
const dayText = (iso) =>
  new Intl.DateTimeFormat("en-PH", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(
    new Date(iso + "T00:00:00Z")
  );
// today in Iligan, as YYYY-MM-DD, so "not in the past" means the same thing on any server
const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Manila" }).format(new Date());
function dayPlus(iso, days) {
  const d = new Date(iso + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

// The chat, locked for this transaction so two answers to the same offer cannot both land.
async function lockedThread(client, id) {
  const { rows } = await client.query("select kind, status from threads where id = $1 for update", [id]);
  return rows[0];
}

// Make an offer, or a counter-offer. Any open offer in the chat is replaced by it.
messages.post("/api/threads/:id/offers", checked(NewOffer), async (c) => {
  const id = Number(c.req.param("id"));
  if (!Number.isInteger(id)) return c.json({ error: "Unknown conversation." }, 404);
  const user = await whoever(c);
  if (!user) return c.json({ error: "Sign in first." }, 401);
  const { rent, moveIn, note } = c.req.valid("json");
  const now = today();
  if (moveIn < now) return c.json({ error: "moveIn: The move-in day cannot be in the past.", field: "moveIn" }, 400);
  if (moveIn > dayPlus(now, 366)) {
    return c.json({ error: "moveIn: Pick a move-in day within the next year.", field: "moveIn" }, 400);
  }

  const client = await db.connect();
  try {
    if (!(await memberOf(id, user.id))) return c.json({ error: "Unknown conversation." }, 404);
    const shut = await closedFor(id, user.id);
    if (shut) return closed(c, shut);
    if (await overLimit(user.id)) return tooMany(c);

    await client.query("begin");
    const thread = await lockedThread(client, id);
    if (thread.kind !== "dm" || !["inquiry", "negotiating"].includes(thread.status)) {
      await client.query("rollback");
      return c.json({ error: "This deal is already settled, so there is nothing to offer on." }, 409);
    }
    const open = await client.query(
      `update messages set data = data || '{"status": "replaced"}'
        where thread_id = $1 and kind = 'offer' and data->>'status' = 'open' returning id`,
      [id]
    );
    const m = await post(id, user.id, "offer", note?.trim() ?? "", {
      rent,
      moveIn,
      status: "open",
      replaces: open.rows[0]?.id ?? null,
    }, client);
    await client.query("update threads set status = 'negotiating' where id = $1", [id]);
    await client.query("commit");
    return c.json(messageToApi(m, user.id), 201);
  } catch {
    await client.query("rollback").catch(() => {});
    return oops(c);
  } finally {
    client.release();
  }
});

// Answer an offer. Answers with the system line it posts.
messages.post("/api/threads/:id/offers/:offerId", checked(OfferAction), async (c) => {
  const id = Number(c.req.param("id"));
  const offerId = Number(c.req.param("offerId"));
  if (!Number.isInteger(id) || !Number.isInteger(offerId)) return c.json({ error: "Unknown offer." }, 404);
  const user = await whoever(c);
  if (!user) return c.json({ error: "Sign in first." }, 401);
  const { action } = c.req.valid("json");

  const client = await db.connect();
  try {
    if (!(await memberOf(id, user.id))) return c.json({ error: "Unknown conversation." }, 404);
    const shut = await closedFor(id, user.id);
    if (shut) return closed(c, shut);

    await client.query("begin");
    const thread = await lockedThread(client, id);
    const found = await client.query(
      "select sender_id, data from messages where id = $1 and thread_id = $2 and kind = 'offer'",
      [offerId, id]
    );
    const offer = found.rows[0];
    let refusal = null;
    if (!offer) refusal = [404, "Unknown offer."];
    else if (offer.data.status !== "open") refusal = [409, "This offer is no longer open."];
    else if (action === "withdraw" && offer.sender_id !== user.id) refusal = [403, "Only the person who made an offer can withdraw it."];
    else if (action !== "withdraw" && offer.sender_id === user.id) refusal = [403, "The other person answers your offer, not you."];
    else if (thread.status === "agreed") refusal = [409, "This deal is already agreed."];
    if (refusal) {
      await client.query("rollback");
      return c.json({ error: refusal[1] }, refusal[0]);
    }

    const outcome = { accept: "accepted", decline: "declined", withdraw: "withdrawn" }[action];
    await client.query("update messages set data = data || jsonb_build_object('status', $1::text) where id = $2", [
      outcome,
      offerId,
    ]);
    if (outcome === "accepted") {
      await client.query("update threads set status = 'agreed' where id = $1", [id]);
      await joinGroup(client, id);
    }

    const terms = `${peso(offer.data.rent)} a month, moving in ${dayText(offer.data.moveIn)}`;
    const body = {
      accepted: `${user.name} accepted the offer: ${terms}.`,
      declined: `${user.name} declined the offer of ${peso(offer.data.rent)} a month.`,
      withdrawn: `${user.name} withdrew the offer of ${peso(offer.data.rent)} a month.`,
    }[outcome];
    const m = await post(id, user.id, "system", body, { offerId, outcome }, client);
    await client.query("commit");
    return c.json(messageToApi(m, user.id), 201);
  } catch {
    await client.query("rollback").catch(() => {});
    return oops(c);
  } finally {
    client.release();
  }
});

/* ---------- tenant groups (phase 3) ---------- */

// The student and the landowner of a direct chat, and its place.
async function dealPeople(client, dmId) {
  const { rows } = await client.query(
    `select t.listing_id, s.user_id as student_id, su.name as student_name, o.user_id as owner_id
       from threads t
       join thread_members s on s.thread_id = t.id and s.role = 'student'
       join "user" su on su.id = s.user_id
       join thread_members o on o.thread_id = t.id and o.role = 'owner'
      where t.id = $1`,
    [dmId]
  );
  return rows[0] ?? null;
}

// After a deal is agreed: the student joins the place's group, which is made on first use with
// the landowner in it. The group is told who joined, never what they pay: one tenant's rent is
// not the others' business. Runs inside the caller's transaction.
async function joinGroup(client, dmId) {
  const d = await dealPeople(client, dmId);
  if (!d) return;
  // the unique index in 010 makes this safe when two deals are agreed at once
  await client.query(
    "insert into threads (kind, listing_id) values ('group', $1) on conflict (listing_id) where kind = 'group' do nothing",
    [d.listing_id]
  );
  const g = (await client.query("select id from threads where kind = 'group' and listing_id = $1", [d.listing_id]))
    .rows[0].id;
  // the landowner sees the whole group (joined_at stays NULL); a student from today
  await client.query(
    "insert into thread_members (thread_id, user_id, role) values ($1, $2, 'owner') on conflict do nothing",
    [g, d.owner_id]
  );
  const added = await client.query(
    `insert into thread_members (thread_id, user_id, role, joined_at, last_read_at)
     values ($1, $2, 'student', now(), now()) on conflict do nothing returning 1`,
    [g, d.student_id]
  );
  if (added.rowCount) await post(g, null, "system", `${d.student_name} joined the group.`, {}, client);
}

// Cancel an agreed deal, from its direct chat. Either side may: plans change. The accepted offer
// becomes "cancelled", the chat goes back to negotiating (keep talking, or make a new offer), and
// the student leaves the place's group. Answers with the system line it posts in the chat.
messages.post("/api/threads/:id/cancel", async (c) => {
  const id = Number(c.req.param("id"));
  if (!Number.isInteger(id)) return c.json({ error: "Unknown conversation." }, 404);
  const user = await whoever(c);
  if (!user) return c.json({ error: "Sign in first." }, 401);

  const client = await db.connect();
  try {
    if (!(await memberOf(id, user.id))) return c.json({ error: "Unknown conversation." }, 404);
    await client.query("begin");
    const thread = await lockedThread(client, id);
    if (thread.kind !== "dm" || thread.status !== "agreed") {
      await client.query("rollback");
      return c.json({ error: "Only an agreed deal can be cancelled." }, 409);
    }
    const accepted = await client.query(
      `update messages set data = data || '{"status": "cancelled"}'
        where id = (select id from messages where thread_id = $1 and kind = 'offer' and data->>'status' = 'accepted'
                     order by id desc limit 1)
        returning id`,
      [id]
    );
    await client.query("update threads set status = 'negotiating' where id = $1", [id]);

    const d = await dealPeople(client, id);
    if (d) {
      const left = await client.query(
        `delete from thread_members
          where user_id = $1 and role = 'student'
            and thread_id = (select id from threads where kind = 'group' and listing_id = $2)
          returning thread_id`,
        [d.student_id, d.listing_id]
      );
      if (left.rowCount) {
        await post(left.rows[0].thread_id, null, "system", `${d.student_name} left the group.`, {}, client);
      }
    }

    const m = await post(
      id,
      user.id,
      "system",
      `${user.name} cancelled the deal. You can keep talking, or make a new offer.`,
      { offerId: accepted.rows[0]?.id ?? null, outcome: "cancelled" },
      client
    );
    await client.query("commit");
    return c.json(messageToApi(m, user.id), 201);
  } catch {
    await client.query("rollback").catch(() => {});
    return oops(c);
  } finally {
    client.release();
  }
});

/* ---------- blocking ---------- */

// The other person of a direct chat I am in: their id, or null when I am not in it. A group has
// no single other person, so `group` says so instead.
async function otherInDm(threadId, userId) {
  const { rows } = await db.query(
    `select t.kind, (select om.user_id from thread_members om where om.thread_id = t.id and om.user_id <> $2 limit 1) as other_id
       from threads t join thread_members me on me.thread_id = t.id and me.user_id = $2
      where t.id = $1`,
    [threadId, userId]
  );
  return rows[0] ?? null;
}

// Block, or unblock, the other person of a direct chat. Blocking closes every direct chat
// between the two of us, both ways; it never tells them, and reporting still works.
async function blockRoute(c, on) {
  const id = Number(c.req.param("id"));
  if (!Number.isInteger(id)) return c.json({ error: "Unknown conversation." }, 404);
  const user = await whoever(c);
  if (!user) return c.json({ error: "Sign in first." }, 401);
  try {
    const chat = await otherInDm(id, user.id);
    if (!chat) return c.json({ error: "Unknown conversation." }, 404);
    if (chat.kind !== "dm" || !chat.other_id) return c.json({ error: "Only a direct conversation can be blocked." }, 409);
    if (on) {
      await db.query("insert into blocks (blocker_id, blocked_id) values ($1, $2) on conflict do nothing", [
        user.id,
        chat.other_id,
      ]);
    } else {
      await db.query("delete from blocks where blocker_id = $1 and blocked_id = $2", [user.id, chat.other_id]);
    }
    return c.json({ ok: true });
  } catch {
    return oops(c);
  }
}
messages.post("/api/threads/:id/block", (c) => blockRoute(c, true));
messages.delete("/api/threads/:id/block", (c) => blockRoute(c, false));

// The people I have blocked, newest first. Only the blocker ever sees a block.
messages.get("/api/blocks", async (c) => {
  const user = await whoever(c);
  if (!user) return c.json({ error: "Sign in first." }, 401);
  try {
    const { rows } = await db.query(
      `select b.blocked_id, u.name, u.role, b.created_at from blocks b join "user" u on u.id = b.blocked_id
        where b.blocker_id = $1 order by b.created_at desc`,
      [user.id]
    );
    return c.json(rows.map((r) => ({ userId: r.blocked_id, name: r.name, role: r.role, at: r.created_at })));
  } catch {
    return oops(c);
  }
});

// Unblock from that list, which also covers people whose chats are gone (a deleted listing).
messages.delete("/api/blocks/:userId", async (c) => {
  const user = await whoever(c);
  if (!user) return c.json({ error: "Sign in first." }, 401);
  try {
    const gone = await db.query("delete from blocks where blocker_id = $1 and blocked_id = $2", [
      user.id,
      c.req.param("userId"),
    ]);
    if (!gone.rowCount) return c.json({ error: "You have not blocked them." }, 404);
    return c.json({ ok: true });
  } catch {
    return oops(c);
  }
});
