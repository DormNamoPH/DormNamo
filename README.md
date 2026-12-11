# DormNamo

DormNamo helps students find a room near the colleges of Iligan City and helps landowners list one. Students compare boarding houses and dorms by price, room type, straight-line distance from campus and rating, then message the landowner, without visiting every place first.

Status: in development on the `revamp` branch, not yet deployed. The original site lives on `main`.

## What it does

- **Rooms:** search and filter the listings near MSU-IIT, Iligan Capitol College, Iligan Medical Center College, Lyceum of Iligan Foundation, St. Michael's College and St. Peter's College, as a list or on a map.
- **Room pages:** photos, details, a map pin, nearby shops and services, and reviews from students who agreed a deal through DormNamo.
- **Discover:** one room per screen, ranked by the student's preferences and by what they save or pass on. The ranking is learned in the browser and never leaves it.
- **Namo:** a helper on the home page that turns a plain question ("aircon near MSU-IIT under 3000") into a search.
- **Messages:** chats between students and landowners, offers, and group chats for tenants of one place.
- **Landowners and admins:** a landowner adds and edits listings, an admin approves them, and anyone can report a listing, chat or review.

Sign-in is with Google only.

## Stack

- **Frontend:** React 19 with Vite, JavaScript (JSX) and plain CSS, Leaflet for maps, in `web/`
- **Backend:** Node 20+ with Hono, Better Auth and zod, in `server/`
- **Database:** PostgreSQL 19, migrations as numbered `.sql` files in `server/sql/`
- **Services:** Cloudinary (photos), Groq (part of Namo), OpenStreetMap (maps, nearby places) and FOSSGIS (walking routes)

## Run it

Needs Node 20 or newer, and PostgreSQL for the API. The database setup and the keys `server/.env` takes are in [specs.md](docs/specs.md#local-setup).

```bash
# terminal 1: the API on http://localhost:8787
cd server
npm install
npm run dev

# terminal 2: the page on http://localhost:5173 (open this one)
cd web
npm install
npm run dev
```

The page works without the API: it falls back to the listings in `web/src/data/houses.js`.

In `web/`, `npm run lint` checks the code and `npm run build` writes the production files to `web/dist`. In `server/`, `npm run fetch-places` refreshes the nearby places (monthly) and `npm run sweep-photos` lists photo files nothing uses (`-- --delete` removes them).

## Docs

- [Specification](docs/specs.md): what the site does, the architecture, data model and milestones
- [API](docs/api.md): what each route promises
- [Schema](docs/schema.md): the tables
- [Considerations](docs/considerations.md): what the site may learn about students, and from where
- [Backend explained](docs/architecture.md): servers, HTTP, Hono, PostgreSQL and migrations, for beginners
- [Frontend explained](docs/frontend-explained.md): React, Vite, components, state and hooks, for beginners
- [Build process](docs/build-process.md)
