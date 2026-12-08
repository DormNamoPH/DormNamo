# DormNamo

DormNamo helps students find a room near MSU-IIT in Iligan City and helps landowners list one. Students compare real boarding houses and dorms by price, room type, straight-line distance and Google rating, without visiting every one.

Status: in development. The home page is being rebuilt in React and reads its listings from a local file; the server and database exist and serve a test listing. Logins, landowner listings and messages are planned.

## Stack

- **Frontend:** React 19 with Vite, JavaScript (JSX) and plain CSS, in `web/`
- **Backend:** Node with Hono, in `server/`
- **Database:** PostgreSQL 19, migrations as numbered `.sql` files in `server/sql/`

## Run it

Needs Node 20 or newer, and PostgreSQL for the API. The database setup is in [specs.md](docs/specs.md#local-setup).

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

In `web/`, `npm run lint` checks the code and `npm run build` writes the production files to `web/dist`.

## Docs

- [Specification](docs/specs.md): what the site does, the architecture, data model, API and milestones
- [Backend explained](docs/architecture.md): servers, HTTP, Hono, PostgreSQL and migrations, for beginners
- [Frontend explained](docs/frontend-explained.md): React, Vite, components, state and hooks, for beginners
