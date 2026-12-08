import { Hono } from "hono";
import { zValidator } from "@hono/zod-validator";
import { db } from "./db.js";
import { auth } from "./auth.js";
import { ChatReport, ListingReport, ReportDecision } from "./schemas.js";

// Reports: anyone signed in flags a listing, or a chat they are in, and an admin decides.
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
      `insert into reports (reporter_id, listing_id, thread_id, reason, note)
       values ($1, $2, $3, $4, $5) returning id`,
      [userId, target.listingId ?? null, target.threadId ?? null, reason, note || null] // "" is no note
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

/* ---------- the admin's side ---------- */

// Admins only. Answers [admin, null], or [null, the error to send back].
async function adminOnly(c) {
  const user = await whoever(c);
  if (!user) return [null, c.json({ error: "Sign in first." }, 401)];
  if (user.role !== "admin") return [null, c.json({ error: "Admins only." }, 403)];
  return [user, null];
}

// The open reports, oldest first, each with what the admin needs to decide: the listing, or the
// chat's people and its last messages. Names only; no email leaves the server.
reports.get("/api/reports", async (c) => {
  const [, denied] = await adminOnly(c);
  if (denied) return denied;
  try {
    const { rows } = await db.query(
      `select r.id, r.reason, r.note, r.created_at, r.listing_id, r.thread_id,
              u.name as reporter_name,
              l.name as listing_name, l.status as listing_status, l.owner_id is not null as has_owner,
              tl.id as chat_listing_id, tl.name as chat_listing_name
         from reports r
         join "user" u on u.id = r.reporter_id
         left join listings l on l.id = r.listing_id
         left join threads t on t.id = r.thread_id
         left join listings tl on tl.id = t.listing_id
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
        `select tm.thread_id, tm.role, u.name from thread_members tm
           join "user" u on u.id = tm.user_id where tm.thread_id = any($1)`,
        [threadIds]
      );
      for (const r of m.rows) (members[r.thread_id] ??= []).push({ name: r.name, role: r.role });

      const t = await db.query(
        `select * from (
           select m.thread_id, m.id, m.kind, m.body, m.created_at, u.name as sender_name, tm.role as sender_role,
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
          ? { id: r.listing_id, name: r.listing_name, status: r.listing_status, hasOwner: r.has_owner }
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

// Decide a report. The decision covers every open report on the same listing or chat, so the
// admin answers each problem once, however many people flagged it.
//   close     nothing to do, or dealt with outside the site
//   takedown  a listing only: it goes back to its owner as a draft, with the note as the reason
reports.post("/api/reports/:id/resolve", checked(ReportDecision), async (c) => {
  const id = Number(c.req.param("id"));
  if (!Number.isInteger(id)) return c.json({ error: "Unknown report." }, 404);
  const [admin, denied] = await adminOnly(c);
  if (denied) return denied;
  const { action, note } = c.req.valid("json");

  const client = await db.connect();
  try {
    const found = await client.query("select listing_id, thread_id, status from reports where id = $1", [id]);
    const report = found.rows[0];
    if (!report) return c.json({ error: "Unknown report." }, 404);
    if (report.status !== "open") return c.json({ error: "This report has already been decided." }, 409);
    if (action === "takedown" && !report.listing_id) {
      return c.json({ error: "Only a listing can be taken down. Close a chat report instead." }, 409);
    }

    await client.query("begin");
    if (action === "takedown") {
      await client.query("update listings set status = 'draft', review_note = $1 where id = $2", [
        note,
        report.listing_id,
      ]);
    }
    const sameTarget = report.listing_id ? "listing_id = $3" : "thread_id = $3";
    const done = await client.query(
      `update reports set status = $1, resolved_at = now(), resolved_by = $2
        where status = 'open' and ${sameTarget}`,
      [action === "takedown" ? "actioned" : "closed", admin.id, report.listing_id ?? report.thread_id]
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
