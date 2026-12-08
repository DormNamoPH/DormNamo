import { Hono } from "hono";
import { serve } from "@hono/node-server";
import { serveStatic } from "@hono/node-server/serve-static";
import { fileURLToPath } from "node:url";
import { db } from "./db.js";
import { auth } from "./auth.js";
import { listings } from "./listings.js";
import { messages } from "./messages.js";
import { reports } from "./reports.js";
import { places } from "./places.js";
import { reviews } from "./reviews.js";

const app = new Hono();

// The built React site. Only web/dist is served, so server/.env can never be fetched.
const dist = fileURLToPath(new URL("../web/dist/", import.meta.url));

// API (all routes before serve). The promise each route keeps is in docs/api.md.

app.get("/api/health", async (c) => {
  try {
    await db.query("select 1");
    return c.text("ok");
  } catch {
    return c.text("database down", 503);
  }
});

// Logins: sign up, sign in, sign out and the rest, all handled by Better Auth.
app.on(["GET", "POST"], "/api/auth/*", (c) => auth.handler(c.req.raw));

// Who is signed in? The page asks this on load to show "Sign in" or the user's name.
app.get("/api/me", async (c) => {
  try {
    const session = await auth.api.getSession({ headers: c.req.raw.headers });
    if (!session) return c.json({ user: null });
    const { id, name, email, role } = session.user; // only what the page needs
    return c.json({ user: { id, name, email, role } });
  } catch {
    return c.json({ error: "Database is not answering." }, 503);
  }
});

// Reading and writing listings: see listings.js
app.route("/", listings);

// Chats between students and landowners: see messages.js
app.route("/", messages);
// Reports of listings and chats, and the admin's decisions: see reports.js
app.route("/", reports);
// Nearby places and walking routes on a room page's map: see places.js
app.route("/", places);
// Tenant reviews and saved rooms: see reviews.js
app.route("/", reviews);

// The website. Run `npm run build` in web/ first.
app.use("/*", serveStatic({ root: dist }));

const port = Number(process.env.PORT) || 8787;
serve({ fetch: app.fetch, port });
console.log("DormNamo on http://localhost:" + port);
