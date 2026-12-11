import { Hono } from "hono";
import { zValidator } from "@hono/zod-validator";
import { db } from "./db.js";
import { auth } from "./auth.js";
import { AVATAR_INCOMING, avatarFolderFor, avatarUrl, cloudinary, destroyPhoto, sign } from "./photos.js";
import { NewChatPhoto, ProfileEdit, Setup } from "./schemas.js";

// Your own account: who you are, the welcome step after your first Google sign-in, and your
// display name and profile picture. The promise each route keeps is in docs/api.md, "Your account".
export const account = new Hono();

const oops = (c) => c.json({ error: "Database is not answering." }, 503);

// Turns a failed check into one plain sentence, e.g. "name: At least 2 characters."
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

// What the page gets about you: never more than it needs. `setUp` false means the welcome step
// still has to run. The columns are read fresh, not from the session, because setup changes them.
async function me(id) {
  const { rows } = await db.query(
    `select id, name, email, role, image, onboarded_at is not null as set_up from "user" where id = $1`,
    [id]
  );
  const u = rows[0];
  return u ? { id: u.id, name: u.name, email: u.email, role: u.role, image: u.image, setUp: u.set_up } : null;
}

// Who is signed in? The page asks this on load to show "Sign in" or the user's name.
account.get("/api/me", async (c) => {
  try {
    const user = await whoever(c);
    return c.json({ user: user ? await me(user.id) : null });
  } catch {
    return oops(c);
  }
});

// The welcome step: the role (only now: it is locked afterwards) and the display name.
// Works once. An admin, made by hand in the database, keeps that role whatever is sent.
account.post("/api/me/setup", checked(Setup), async (c) => {
  const user = await whoever(c);
  if (!user) return c.json({ error: "Sign in first." }, 401);
  const { role, name } = c.req.valid("json");
  try {
    const { rowCount } = await db.query(
      `update "user" set role = case when role = 'admin' then role else $2 end, name = $3,
              onboarded_at = now(), "updatedAt" = now()
        where id = $1 and onboarded_at is null`,
      [user.id, role, name]
    );
    if (!rowCount) return c.json({ error: "This account is already set up." }, 409);
    return c.json({ user: await me(user.id) });
  } catch {
    return oops(c);
  }
});

// A new display name. Nothing else about the account changes here.
account.patch("/api/me", checked(ProfileEdit), async (c) => {
  const user = await whoever(c);
  if (!user) return c.json({ error: "Sign in first." }, 401);
  try {
    await db.query(`update "user" set name = $2, "updatedAt" = now() where id = $1`, [user.id, c.req.valid("json").name]);
    return c.json({ user: await me(user.id) });
  } catch {
    return oops(c);
  }
});

/* ---------- profile picture ---------- */

// The uploaded picture this account has now, if any, so a new one or a removal can delete it.
async function uploadedPhoto(userId) {
  const { rows } = await db.query(`select photo_public_id from "user" where id = $1`, [userId]);
  return rows[0]?.photo_public_id ?? null;
}

// Permission to upload one picture into this account's own folder, shrunk on arrival.
account.post("/api/me/photo-signature", async (c) => {
  const user = await whoever(c);
  if (!user) return c.json({ error: "Sign in first." }, 401);
  const keys = cloudinary();
  if (!keys) return c.json({ error: "Photos are not set up yet." }, 503);
  const timestamp = Math.round(Date.now() / 1000);
  const folder = avatarFolderFor(user.id);
  const transformation = AVATAR_INCOMING; // signed, so the browser cannot leave it out
  return c.json({
    cloudName: keys.cloudName,
    apiKey: keys.apiKey, // public: it travels with the upload anyway
    timestamp,
    folder,
    transformation,
    signature: sign({ folder, timestamp, transformation }, keys.apiSecret),
  });
});

// Make an uploaded picture the profile picture, after checking Cloudinary signed it and it sits
// in this account's folder. The one it replaces, if uploaded, is deleted at Cloudinary.
account.post("/api/me/photos", checked(NewChatPhoto), async (c) => {
  const user = await whoever(c);
  if (!user) return c.json({ error: "Sign in first." }, 401);
  const keys = cloudinary();
  if (!keys) return c.json({ error: "Photos are not set up yet." }, 503);
  const { publicId, version, signature } = c.req.valid("json");
  if (!publicId.startsWith(avatarFolderFor(user.id) + "/")) {
    return c.json({ error: "That picture belongs to someone else.", field: "publicId" }, 400);
  }
  if (sign({ public_id: publicId, version }, keys.apiSecret) !== signature) {
    return c.json({ error: "Cloudinary did not sign that picture.", field: "signature" }, 400);
  }
  try {
    const before = await uploadedPhoto(user.id);
    await db.query(`update "user" set image = $2, photo_public_id = $3, "updatedAt" = now() where id = $1`, [
      user.id,
      avatarUrl(keys.cloudName, publicId),
      publicId,
    ]);
    // a failed delete is not fatal: sweep-photos removes any picture no account uses
    if (before && before !== publicId) await destroyPhoto(before);
    return c.json({ user: await me(user.id) }, 201);
  } catch {
    return oops(c);
  }
});

// No profile picture: initials show instead. An uploaded one is deleted at Cloudinary.
account.delete("/api/me/photo", async (c) => {
  const user = await whoever(c);
  if (!user) return c.json({ error: "Sign in first." }, 401);
  try {
    const before = await uploadedPhoto(user.id);
    await db.query(`update "user" set image = null, photo_public_id = null, "updatedAt" = now() where id = $1`, [
      user.id,
    ]);
    if (before) await destroyPhoto(before);
    return c.json({ user: await me(user.id) });
  } catch {
    return oops(c);
  }
});
