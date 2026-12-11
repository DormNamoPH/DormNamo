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
import { account } from "./account.js";
import { ask } from "./ask.js";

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

// Who is signed in, the welcome step, your name and profile picture: see account.js
app.route("/", account);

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
// Ask Namo: a question in, filters out. See ask.js
app.route("/", ask);

// The website. Run `npm run build` in web/ first.
app.use("/*", serveStatic({ root: dist }));

// Expired sign-ins. Signing out deletes one, but a browser that just stops coming back leaves its
// row, with an IP address in it, forever. Better Auth only drops one it happens to look up, so the
// server sweeps them itself: at start and then every hour. A failure only waits for the next hour.
async function dropExpiredSessions() {
  try {
    await db.query(`delete from "session" where "expiresAt" < now()`);
  } catch (err) {
    console.error("Could not delete expired sign-ins:", err.message);
  }
}
dropExpiredSessions();
setInterval(dropExpiredSessions, 60 * 60 * 1000);

const port = Number(process.env.PORT) || 8787;
serve({ fetch: app.fetch, port });
console.log("DormNamo on http://localhost:" + port);
