import { Hono } from "hono";
import { zValidator } from "@hono/zod-validator";
import { db } from "./db.js";
import { auth } from "./auth.js";
import { ChatReport, ListingReport, ReportDecision, ReviewReport } from "./schemas.js";
import { LIVE, VISIBLE_REVIEW } from "./listings.js";
import { chatPhotoToApi } from "./photos.js";

// Reports: anyone signed in flags a listing, a chat they are in, or a tenant review, and an
// admin decides.
// The promise each route keeps is in docs/api.md, under "Reports".
// A reported chat is the only chat an admin can read, and only through its report.
export const reports = new Hono();

const DAY_LIMIT = 10; // reports a day per person: enough for honest use, too few to flood the admin
const TRANSCRIPT = 100; // the last this-many messages of a reported chat reach the admin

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

async function overLimit(userId) {
  const { rows } = await db.query(
    "select count(*)::int n from reports where reporter_id = $1 and created_at > now() - interval '1 day'",
    [userId]
  );
  return rows[0].n >= DAY_LIMIT;
}

// Stores one report. The unique indexes in 009_reports.sql allow one open report per person per
// thing, so a second press answers 409 instead of piling up copies.
async function file(c, userId, target, { reason, note }) {
  if (await overLimit(userId)) {
    return c.json({ error: "That is a lot of reports for one day. Try again tomorrow." }, 429);
  }
  try {
    const { rows } = await db.query(
      `insert into reports (reporter_id, listing_id, thread_id, review_id, reason, note)
       values ($1, $2, $3, $4, $5, $6) returning id`,
      [userId, target.listingId ?? null, target.threadId ?? null, target.reviewId ?? null, reason, note || null] // "" is no note
    );
    return c.json({ id: rows[0].id }, 201);
  } catch (err) {
    if (err.code === "23505") {
      return c.json({ error: "You have already reported this. An admin will look at it." }, 409);
    }
    throw err;
  }
}

/* ---------- reporting ---------- */

// Report a live listing: a scam, wrong details, or a place that is no longer available.
reports.post("/api/listings/:id/report", checked(ListingReport), async (c) => {
  const id = Number(c.req.param("id"));
  if (!Number.isInteger(id)) return c.json({ error: "Unknown listing." }, 404);
  const user = await whoever(c);
  if (!user) return c.json({ error: "Sign in first." }, 401);
  try {
    const found = await db.query("select owner_id, status from listings where id = $1", [id]);
    const listing = found.rows[0];
    // only what students can see can be reported; a draft or a waiting one is not public
    if (!listing || listing.status !== "published") return c.json({ error: "Unknown listing." }, 404);
    if (listing.owner_id === user.id) return c.json({ error: "This is your own listing." }, 409);
    return await file(c, user.id, { listingId: id }, c.req.valid("json"));
  } catch {
    return oops(c);
  }
});

// Report a chat you are in. Not being in it answers the same as no such chat.
reports.post("/api/threads/:id/report", checked(ChatReport), async (c) => {
  const id = Number(c.req.param("id"));
  if (!Number.isInteger(id)) return c.json({ error: "Unknown conversation." }, 404);
  const user = await whoever(c);
  if (!user) return c.json({ error: "Sign in first." }, 401);
  try {
    const member = await db.query("select 1 from thread_members where thread_id = $1 and user_id = $2", [
      id,
      user.id,
    ]);
    if (!member.rows.length) return c.json({ error: "Unknown conversation." }, 404);
    return await file(c, user.id, { threadId: id }, c.req.valid("json"));
  } catch {
    return oops(c);
  }
});

// Report a tenant review anyone can see: false, or abusive. Not your own.
reports.post("/api/reviews/:id/report", checked(ReviewReport), async (c) => {
  const id = Number(c.req.param("id"));
  if (!Number.isInteger(id)) return c.json({ error: "Unknown review." }, 404);
  const user = await whoever(c);
  if (!user) return c.json({ error: "Sign in first." }, 401);
  try {
    const found = await db.query(
      `select r.author_id from reviews r join listings on listings.id = r.listing_id
        where r.id = $1 and ${VISIBLE_REVIEW} and ${LIVE}`,
      [id]
    );
    if (!found.rows.length) return c.json({ error: "Unknown review." }, 404);
    if (found.rows[0].author_id === user.id) return c.json({ error: "This is your own review." }, 409);
    return await file(c, user.id, { reviewId: id }, c.req.valid("json"));
  } catch {
    return oops(c);
  }
});

/* ---------- the admin's side ---------- */

// Admins only. Answers [admin, null], or [null, the error to send back].
async function adminOnly(c) {
  const user = await whoever(c);
  if (!user) return [null, c.json({ error: "Sign in first." }, 401)];
  if (user.role !== "admin") return [null, c.json({ error: "Admins only." }, 403)];
  return [user, null];
}

// The open reports, oldest first, each with what the admin needs to decide: the listing and its
// owner, or the chat's people and its last messages. Names and account ids (for "suspend") only;
// no email leaves the server.
reports.get("/api/reports", async (c) => {
  const [, denied] = await adminOnly(c);
  if (denied) return denied;
  try {
    const { rows } = await db.query(
      `select r.id, r.reason, r.note, r.created_at, r.listing_id, r.thread_id, r.review_id,
              rv.overall as rv_overall, rv.body as rv_body, rv.reply as rv_reply, rv.created_at as rv_at,
              ra.id as rv_author_id, ra.name as rv_author_name, ra.role as rv_author_role,
              ra.suspended_at is not null as rv_author_suspended, rl.id as rv_listing_id, rl.name as rv_listing_name,
              u.name as reporter_name,
              l.name as listing_name, l.status as listing_status, l.owner_id is not null as has_owner,
              lo.id as owner_id, lo.name as owner_name, lo.role as owner_role,
              lo.suspended_at is not null as owner_suspended,
              tl.id as chat_listing_id, tl.name as chat_listing_name
         from reports r
         join "user" u on u.id = r.reporter_id
         left join listings l on l.id = r.listing_id
         left join "user" lo on lo.id = l.owner_id
         left join threads t on t.id = r.thread_id
         left join listings tl on tl.id = t.listing_id
         left join reviews rv on rv.id = r.review_id
         left join "user" ra on ra.id = rv.author_id
         left join listings rl on rl.id = rv.listing_id
        where r.status = 'open'
        order by r.created_at
        limit 200`
    );

    // the chats behind the chat reports: who is in each, and its last messages
    const threadIds = [...new Set(rows.filter((r) => r.thread_id).map((r) => r.thread_id))];
    const members = {};
    const transcripts = {};
    if (threadIds.length) {
      const m = await db.query(
        `select tm.thread_id, tm.role, tm.user_id, u.name, u.role as account_role,
                u.suspended_at is not null as suspended
           from thread_members tm
           join "user" u on u.id = tm.user_id where tm.thread_id = any($1)`,
        [threadIds]
      );
      for (const r of m.rows) {
        (members[r.thread_id] ??= []).push({
          id: r.user_id,
          name: r.name,
          role: r.role,
          suspended: r.suspended,
          isAdmin: r.account_role === "admin", // an admin cannot be suspended
        });
      }

      const t = await db.query(
        `select * from (
           select m.thread_id, m.id, m.kind, m.body, m.data, m.created_at, u.name as sender_name, tm.role as sender_role,
                  row_number() over (partition by m.thread_id order by m.id desc) as n
             from messages m
             left join "user" u on u.id = m.sender_id
             left join thread_members tm on tm.thread_id = m.thread_id and tm.user_id = m.sender_id
            where m.thread_id = any($1)
         ) last where n <= $2 order by thread_id, id`,
        [threadIds, TRANSCRIPT]
      );
      for (const r of t.rows) {
        (transcripts[r.thread_id] ??= []).push({
          id: r.id,
          kind: r.kind,
          body: r.body,
          // a photo is part of what was said, so the admin sees it too (signed, as in the chat)
          photo: r.kind === "photo" ? chatPhotoToApi(r.data) : null,
          sender: r.sender_name,
          role: r.sender_role,
          at: r.created_at,
        });
      }
    }

    return c.json(
      rows.map((r) => ({
        id: r.id,
        reason: r.reason,
        note: r.note,
        at: r.created_at,
        reporter: { name: r.reporter_name },
        listing: r.listing_id
          ? {
              id: r.listing_id,
              name: r.listing_name,
              status: r.listing_status,
              hasOwner: r.has_owner,
              owner: r.owner_id
                ? { id: r.owner_id, name: r.owner_name, suspended: r.owner_suspended, isAdmin: r.owner_role === "admin" }
                : null,
            }
          : null,
        // a reported review: its words, stars and author (who can be suspended)
        review: r.review_id
          ? {
              id: r.review_id,
              listing: { id: r.rv_listing_id, name: r.rv_listing_name },
              overall: r.rv_overall,
              body: r.rv_body,
              reply: r.rv_reply,
              at: r.rv_at,
              author: {
                id: r.rv_author_id,
                name: r.rv_author_name,
                suspended: r.rv_author_suspended,
                isAdmin: r.rv_author_role === "admin",
              },
            }
          : null,
        chat: r.thread_id
          ? {
              id: r.thread_id,
              listing: { id: r.chat_listing_id, name: r.chat_listing_name },
              members: members[r.thread_id] ?? [],
              messages: transcripts[r.thread_id] ?? [],
            }
          : null,
      }))
    );
  } catch {
    return oops(c);
  }
});

// Decide a report. The decision covers every open report on the same listing, chat or review,
// so the admin answers each problem once, however many people flagged it.
//   close     nothing to do, or dealt with outside the site
//   takedown  a listing goes back to its owner as a draft; a review is hidden from everyone but
//             its author. Either way the note is the reason they read.
//   suspend   one person (the listing's owner, the review's author, or someone in the chat) is suspended, with the
//             note as the reason they read; they are signed out at once (see suspend())
reports.post("/api/reports/:id/resolve", checked(ReportDecision), async (c) => {
  const id = Number(c.req.param("id"));
  if (!Number.isInteger(id)) return c.json({ error: "Unknown report." }, 404);
  const [admin, denied] = await adminOnly(c);
  if (denied) return denied;
  const { action, note, userId } = c.req.valid("json");

  const client = await db.connect();
  try {
    const found = await client.query("select listing_id, thread_id, review_id, status from reports where id = $1", [id]);
    const report = found.rows[0];
    if (!report) return c.json({ error: "Unknown report." }, 404);
    if (report.status !== "open") return c.json({ error: "This report has already been decided." }, 409);
    if (action === "takedown" && report.thread_id) {
      return c.json({ error: "A chat cannot be taken down. Close the report, or suspend someone." }, 409);
    }
    // only someone this report is about: the listing's owner, or a person in the chat
    if (action === "suspend") {
      const who = report.listing_id
        ? await client.query(
            `select u.id, u.role from listings l join "user" u on u.id = l.owner_id where l.id = $1 and u.id = $2`,
            [report.listing_id, userId]
          )
        : report.review_id
        ? await client.query(
            `select u.id, u.role from reviews r join "user" u on u.id = r.author_id where r.id = $1 and u.id = $2`,
            [report.review_id, userId]
          )
        : await client.query(
            `select u.id, u.role from thread_members tm join "user" u on u.id = tm.user_id
              where tm.thread_id = $1 and u.id = $2`,
            [report.thread_id, userId]
          );
      if (!who.rows.length) return c.json({ error: "That person is not part of this report.", field: "userId" }, 400);
      if (who.rows[0].role === "admin") return c.json({ error: "An admin account cannot be suspended here." }, 409);
    }

    await client.query("begin");
    if (action === "suspend") await suspend(client, userId, note, admin.id);
    if (action === "takedown" && report.listing_id) {
      await client.query("update listings set status = 'draft', review_note = $1 where id = $2", [
        note,
        report.listing_id,
      ]);
    }
    if (action === "takedown" && report.review_id) {
      await client.query("update reviews set removed_reason = $1 where id = $2", [note, report.review_id]);
    }
    const sameTarget = report.listing_id ? "listing_id = $3" : report.review_id ? "review_id = $3" : "thread_id = $3";
    const done = await client.query(
      `update reports set status = $1, resolved_at = now(), resolved_by = $2
        where status = 'open' and ${sameTarget}`,
      [action === "close" ? "closed" : "actioned", admin.id, report.listing_id ?? report.review_id ?? report.thread_id]
    );
    await client.query("commit");
    return c.json({ resolved: done.rowCount });
  } catch {
    await client.query("rollback").catch(() => {});
    return oops(c);
  } finally {
    client.release();
  }
});

/* ---------- suspended accounts ---------- */

// Suspend one account, inside the caller's transaction. Already suspended: the first reason
// stands. Deleting their sessions signs them out everywhere at once; auth.js then refuses any new
// one. Their listings drop off the site by themselves (LIVE in listings.js).
async function suspend(client, userId, reason, adminId) {
  await client.query(
    `update "user" set suspended_at = now(), suspended_reason = $2, suspended_by = $3
      where id = $1 and suspended_at is null`,
    [userId, reason, adminId]
  );
  await client.query('delete from "session" where "userId" = $1', [userId]);
}

// Everyone suspended, newest first, so the admin can lift a mistake.
reports.get("/api/suspensions", async (c) => {
  const [, denied] = await adminOnly(c);
  if (denied) return denied;
  try {
    const { rows } = await db.query(
      `select u.id, u.name, u.role, u.suspended_at, u.suspended_reason, b.name as by_name,
              (select count(*)::int from listings l where l.owner_id = u.id and l.status = 'published') as hidden
         from "user" u left join "user" b on b.id = u.suspended_by
        where u.suspended_at is not null
        order by u.suspended_at desc`
    );
    return c.json(
      rows.map((r) => ({
        id: r.id,
        name: r.name,
        role: r.role,
        at: r.suspended_at,
        reason: r.suspended_reason,
        by: r.by_name ?? null,
        hiddenListings: r.hidden, // published listings that come back when it is lifted
      }))
    );
  } catch {
    return oops(c);
  }
});

// Lift a suspension: they can sign in again, and their published listings are back on the site.
reports.post("/api/suspensions/:userId/lift", async (c) => {
  const [, denied] = await adminOnly(c);
  if (denied) return denied;
  try {
    const { rowCount } = await db.query(
      `update "user" set suspended_at = null, suspended_reason = null, suspended_by = null
        where id = $1 and suspended_at is not null`,
      [c.req.param("userId")]
    );
    if (!rowCount) return c.json({ error: "That account is not suspended." }, 404);
    return c.json({ lifted: true });
  } catch {
    return oops(c);
  }
});
