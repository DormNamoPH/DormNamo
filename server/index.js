import { Hono } from "hono";
import { serve } from "@hono/node-server";
import { serveStatic } from "@hono/node-server/serve-static";
import { fileURLToPath } from "node:url";
import { db } from "./db.js";
import { auth } from "./auth.js";

const app = new Hono();

// The built React site. Only web/dist is served, so server/.env can never be fetched.
const dist = fileURLToPath(new URL("../web/dist/", import.meta.url));

// API (all routes before serve). The promise each route keeps is in docs/api.md.

// numeric columns come back from pg as strings ("0.40"); the API sends numbers
const num = (value) => (value == null ? null : Number(value));

app.get("/api/health", async (c) => {
  try {
    await db.query("select 1");
    return c.text("ok");
  } catch {
    return c.text("database down", 503);
  }
});

app.get("/api/listings", async (c) => {
  try {
    const { rows } = await db.query(
      `select id, name, area, type, distance_km, rent, rating,
              rating_count, contact, amenities, school, description, maps_url
         from listings order by id` // the page does its own sorting; id order matches houses.js
    );
    // database names (snake_case) -> API names (camelCase)
    return c.json(
      rows.map((r) => ({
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
      }))
    );
  } catch {
    return c.json({ error: "Database is not answering." }, 503);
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

// The website. Run `npm run build` in web/ first.
app.use("/*", serveStatic({ root: dist }));

const port = Number(process.env.PORT) || 8787;
serve({ fetch: app.fetch, port });
console.log("DormNamo on http://localhost:" + port);