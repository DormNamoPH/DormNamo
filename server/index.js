import { Hono } from "hono";
import { serve } from "@hono/node-server";
import { serveStatic } from "@hono/node-server/serve-static";
import { fileURLToPath } from "node:url";
import pg from "pg";

const app = new Hono();
const db = new pg.Pool({ connectionString: process.env.DATABASE_URL });
const site = fileURLToPath(new URL("../", import.meta.url)); // the dormnamo_2.0 folder

// API
app.get("/api/health", async (c) => {
  await db.query("select 1"); // fails loudly if the database is down
  return c.text("ok");
});

// The website. Only these paths are served, so server/.env can never be fetched.
app.use("/shared/*", serveStatic({ root: site }));
app.use("/img/*", serveStatic({ root: site }));
app.get("/", serveStatic({ path: site + "index.html" }));
app.get("/health.html", serveStatic({ path: site + "health.html" }));

const port = Number(process.env.PORT) || 8787;
serve({ fetch: app.fetch, port });
console.log("DormNamo on http://localhost:" + port);

app.get("/api/listings", async (c) => {
  const { rows } = await db.query(
    "select id, name, area, type, distance_km, rent, rating from listings order by distance_km"
  );
  return c.json(rows);
});