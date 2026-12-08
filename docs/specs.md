# DormNamo specification

DormNamo helps students find a room near MSU-IIT in Iligan City and helps landowners list one. This spec covers the rebuild on the `revamp` branch: what the site does, how it is built, and the order the work happens in. The original site stays on `main` and is not changed by this work.

Status: in development. The home page is being rebuilt in Vite + React (`web/`) and runs on `web/src/data/houses.js`; the old static page stays until the React version is accepted. The server and database exist and serve a test listing.

## Core actions

Every feature serves one of these. A feature that serves none waits.

| # | Action | Who | Status |
| --- | --- | --- | --- |
| 1 | Find a room by budget, type, distance and must-haves | Student | Built on `data.js`; moving to the database |
| 2 | See a listing's details and contact the owner | Student | Details dialog built; contact is a phone link |
| 3 | Save rooms to come back to | Student | Built in `localStorage`; moves to the database after logins |
| 4 | List a place | Landowner | Not started; needs logins |
| 5 | Message a landowner | Both | Not started |

## Rules that never bend

- **Never invent rent.** A listing without a published rent stores `NULL` and shows "Rate on request" or "Ask the owner for rent". With a budget filter on, it is hidden rather than guessed into range.
- **Distances are straight-line** from the campus centre. Never call them walking distances.
- **The server is the authority.** The browser never talks to the database. Every write is checked on the server for login, ownership and field types.
- **No secrets in git.** Passwords live in `server/.env`, which `.gitignore` excludes.
- **Listing text goes into the page as JSX text**, which React escapes, never through `dangerouslySetInnerHTML`, because names and descriptions come from owners and outside sources.
- **The page never goes blank.** If the API is down or slow, the home page falls back to `web/src/data/houses.js`.

## Architecture

```
development:
  browser ──> Vite dev server (port 5173): the React page, reloaded on every save
                 └─ /api/*  proxied to ──> Hono server (port 8787) ──> PostgreSQL 19 (database "dormnamo")

production (planned, not wired yet):
  browser ──> Hono server ──> /api/*  JSON API ──> PostgreSQL
                 └─ everything else: the built page from web/dist
```

In development two programs run: Vite serves the page and Hono serves the API. Vite forwards every `/api` request to Hono (`web/vite.config.js`), so the page calls `fetch("/api/listings")` exactly as it will in production.

For production, `npm run build` in `web/` writes plain HTML, CSS and JavaScript to `web/dist`, and Hono will serve that folder next to the API. One origin then serves both, so login cookies work without CORS. Until that is wired, Hono still serves the old static page at `http://localhost:8787` from an allowlist of paths (`/`, `/shared/*`, `/img/*`, `/health.html`), so `server/.env` is never reachable.

| Part | Choice | Why |
| --- | --- | --- |
| Frontend | React 19 with Vite, JavaScript (JSX), no TypeScript | Each part of the page is one component; Vite reloads instantly and builds a small bundle |
| Frontend libraries | `react` and `react-dom` only | Plain CSS, no router or UI kit; new libraries are approved first |
| Linting | oxlint, from the Vite template | `npm run lint` in `web/` |
| Web server | Hono on Node (`@hono/node-server`) | Small, with CORS, body limits and upload parsing built in |
| Database driver | `pg` (node-postgres) | The standard driver; Better Auth uses its pool directly |
| Database | PostgreSQL 19, local | Installed and running as a Windows service |
| Logins (planned) | Better Auth, email and password, cookie sessions | Stores its tables in the same PostgreSQL |
| Input checks (planned) | zod via `@hono/zod-validator` | Every request is checked before it reaches the database |
| Photos (planned) | Local `uploads/` folder, Cloudflare R2 when live | Enough to build against; R2 when the site goes public |
| Migrations | Numbered `.sql` files in `server/sql/` | Every statement is visible; no extra tool |

## Data model

![DormNamo database schema](schema.svg)

Today the database has one table, `listings`: one row per place a student can rent. Everything else in the diagram is planned. Migration `002` adds the fields the cards already show, and logins add `owner_id` and `status`, so only the owner can edit a listing and it can be checked before going live. Three tables join later, each pointing back to `listings` or `users`: `photos` (a listing has many), `saved` (the hearts: one row per student and listing) and `users` (made by Better Auth). Column-by-column detail is in [schema.md](schema.md).

### `listings` (exists, migration `001`)

| Column | Type | Notes |
| --- | --- | --- |
| `id` | `serial` primary key | |
| `name` | `text`, required | |
| `area` | `text` | Barangay or street, e.g. "Tibanga" |
| `type` | `text`, required | One of Dormitory, Boarding house, Apartment |
| `distance_km` | `numeric(4,2)` | Straight-line from MSU-IIT |
| `rent` | `integer`, > 0 | Pesos per month; `NULL` when not published |
| `rating` | `numeric(2,1)` | From Google Maps |
| `created_at` | `timestamptz` | Set by the database |

### Planned columns (migration `002`)

These are what the Rooms cards and the details dialog already read from `houses.js` (a copy of `data.js`):

| Column | Type | From `data.js` |
| --- | --- | --- |
| `rating_count` | `integer` | `rc` |
| `contact` | `text` | `c` |
| `amenities` | `text[]` | `am` |
| `school` | `text` | `s` |
| `description` | `text` | `ds` |
| `maps_url` | `text` | the Google Maps link |

After logins, listings also get `owner_id` (who may edit it) and `status` (`draft`, `pending`, `published`), so a landowner's listing is checked before students see it.

### Later tables

`users` and sessions (created by Better Auth), `saved` (user, listing), `photos` (listing, file, credit, licence), then `messages`.

### Migration rules

- One numbered file per change: `001_listings.sql`, `002_listing_details.sql`, and so on.
- A file that has run is never edited. Fix forward with a new file.
- Run as the `dormnamo` user, so it owns the tables: `psql -U dormnamo -d dormnamo -h localhost -f server/sql/00X_name.sql`.

## API

The full contract (inputs, outputs, errors, JSON shapes) is in [api.md](api.md); the tables are in [schema.md](schema.md). This is the summary.

| Method and path | Status | Returns |
| --- | --- | --- |
| `GET /api/health` | Built | `ok` once the database answers; an error otherwise |
| `GET /api/listings` | Built | Published listings as JSON, closest first |
| `GET /api/listings/:id` | Planned | One listing |
| `POST /api/listings` | Planned | Creates a listing; owner login required |
| `PATCH /api/listings/:id` | Planned | Owner of that listing only |
| `/api/auth/*` | Planned | Better Auth sign-up, sign-in, sign-out |
| `GET`, `PUT`, `DELETE /api/saved` | Planned | The signed-in student's saved rooms |

The server sends `camelCase` keys and real numbers, and errors as `{ "error": "..." }` with a matching status code.

## Frontend

The home page lives in `web/` as a Vite + React app. It looks and behaves the same as the old static page (`index.html`, `shared/css/home.css`, `shared/js/home.js`), which stays until the React version is accepted. For a plain-language tour, see [frontend-explained.md](frontend-explained.md).

### Component map

```
App                  page layout and the shared state
├─ Header            logo, segmented nav, "List your place", menu
├─ Hero              headline and subhead
│  ├─ SearchBar      Where, Budget, Room type (three Dropdowns) and Search
│  └─ Strip          moving band of listing names (passed in as children)
├─ Rooms             heading, results count, Sort (a Dropdown), card grid, empty state
│  ├─ Filters        search box, Near (a Dropdown), Max price, type and must-have chips
│  └─ RoomCard       one card per listing
├─ DetailsDialog     native <dialog> with one listing's facts
├─ OwnerBand         the navy landowner band
└─ Footer            footnotes and links
```

`Dropdown` is one reusable component, used five times. `Icon` draws the line icons.

### Where state lives

| State | Lives in | Why there |
| --- | --- | --- |
| `filters`: search, near, max price, types, must-haves, sort | `App` | The hero writes it and Rooms reads it |
| `search`: the hero's three menus before Search is pressed | `App` | "Show all rooms" in Rooms resets it |
| `searchText`: what is in the search box | `App` | The box updates at once; `filters.q` follows 150 ms after typing stops |
| `details`: the open listing and the button that opened it | `App` | Cards and the strip both open the dialog |
| Saved hearts | `useSaved`, `localStorage` key `dn2:saved` | Survives a reload; moves to the database after logins |
| Listings | `useListings` | One place to switch from `houses.js` to the API |
| Open or closed: menu, dropdowns, phone filter panel, strip pause | The component itself | Nothing else needs it |

The rules (matching, sorting, the budget rule, the empty-state hint) are pure functions in `web/src/lib/filters.js`, with no React in them, so they are easy to test.

### Data flow

`useListings()` returns the listings. While `USE_API` is `false` (until migrations 002 and 003 add the card fields) it returns `HOUSES` from `web/src/data/houses.js` straight away. With it on, it fetches `/api/listings` with a two-second timeout, converts each row to the short keys the components read, and keeps `HOUSES` on any failure.

`App` passes the listings and `filters` down as props. `Rooms` runs `filterAndSort(listings, filters)` on every render and draws the cards. Changes travel back up through callbacks such as `onFilter({ near: "MSU-IIT" })`.

Design: Apple-style restraint with the DormNamo blue and gold. Bricolage Grotesque for headings, Figtree for text, both self-hosted from `web/public/fonts`. Gold is used once per screen for the main action. Each component imports its own plain CSS file; the tokens, fonts and base styles are in `web/src/styles`. Checked at 1440, 1024, 390 and 360 px with no sideways scroll.

## Local setup

1. PostgreSQL 19 running. Create the app user and database once, as `postgres`:
   ```sql
   CREATE ROLE dormnamo LOGIN PASSWORD '...';
   CREATE DATABASE dormnamo OWNER dormnamo;
   ```
2. `server/.env`:
   ```
   DATABASE_URL=postgres://dormnamo:PASSWORD@localhost:5432/dormnamo
   PORT=8787
   ```
3. Run the migrations in `server/sql/` in order.
4. Install once: `npm install` in `server/`, then again in `web/`.
5. Run two terminals:
   - `server` → `npm run dev`: the API on `http://localhost:8787`
   - `web` → `npm run dev`: the page on `http://localhost:5173` (open this one)

The page also works with the server stopped: it falls back to `houses.js`. Before committing, run `npm run lint` and `npm run build` in `web/`.

## Milestones

| # | Milestone | Done when | Status |
| --- | --- | --- | --- |
| 1 | Server and database talk | `/api/health` says `ok` | Built; confirm after the `.env` password fix |
| 2 | Listings table and endpoint | `/api/listings` returns the test dorm | Built; confirm after the `.env` password fix |
| 3 | Full listing columns | Migration `002` runs | Next |
| 4 | Real data imported | The 13 places are in the database; the test dorm is gone | |
| 5 | Home page reads the API | A dorm added only in psql shows on the page; with the server stopped the page still works | |
| 6 | Logins | A landowner can sign up and sign in | |
| 7 | Landowners add listings | A signed-in owner creates a listing; someone else cannot edit it | |
| 8 | Photos | Upload with a size limit; the credit stays visible | |
| 9 | Saved rooms, then messages | Hearts follow the account across devices | |

Each milestone ends with a check at desktop and 360 px and a commit to `revamp`.

## Open questions

- **Review before publishing.** Does an admin approve each new listing, or does it go live straight away?
- **Contact.** Phone links only, or messages inside DormNamo from milestone 9?
- **Hosting.** Where the server and database live once the site is public (for example Railway, Render or Fly for the server and Neon for PostgreSQL).
- **The "Wi-Fi" filter.** One listing says "Wi-Fi hotspot", and the filter needs an exact match. Loosen it to "contains Wi-Fi", or tidy the data during the import.
