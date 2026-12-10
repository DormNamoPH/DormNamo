# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

DormNamo helps students find rooms near the colleges of Iligan City (MSU-IIT first; the six schools are `SCHOOLS` in `web/src/data/houses.js`) and lets landowners list them. This repo is the rebuild on branch `revamp`; the original site lives on `main` and must not be touched. The owner is a first-year BSCS student: keep code short, readable and commented for why, not what.

Docs: `docs/specs.md` (plan, data model, milestones), `docs/api.md` (what each route promises), `docs/schema.md` (tables), `docs/architecture.md` (backend explained), `docs/frontend-explained.md` (React explained), `docs/build-process.md`. Keep `docs/api.md` in step when a route changes. `HANDOFF.md` holds the state at the end of the last session (what is built, what waits on the owner, open work): read it at the start of a session and update it at the end of a large one.

## Layout and commands

Versions that change which API is right: React 19, Vite 8, Hono 4, zod 4 (not 3), Better Auth 1.x, `pg` 8. Check docs for these rather than relying on memory.

- `web/`: frontend, Vite + React, JSX only (no TypeScript yet).
  - `cd web && npm run dev` serves on http://localhost:5173 and proxies `/api` to the backend.
  - `npm run build` outputs `web/dist`; `npm run lint` runs oxlint. Both must pass.
  - `src/components/<Name>/<Name>.jsx` + `<Name>.css`, `src/hooks/` (`use*`), `src/lib/` (pure logic: filters, sort, formatting), `src/data/houses.js` (the 13 listings), `src/styles/` (tokens, fonts, base).
  - Shared page state (filters, open dialog, current route) lives in `App.jsx` and flows down as props.
  - Routing is hand-rolled hash routing in `src/hooks/useRoute.js` (no router library): a room lives at `#/room/<id>-<slug>`, the landowner page at `#/landowners` (plus `/new` and `/<id>/edit`), chats at `#/messages` (plus `/<id>`), the privacy notice at `#/privacy`, Discover at `#/discover`, and `App.jsx` switches between them. A hash never reaches the server, so Hono needs no catch-all.
  - Discover (`components/Discover`): a vertical feed, one room per screen (CSS scroll snap, no library): swipe up, drag with the mouse (pointer code in `Discover.jsx`; snapping is off during a drag) or the arrow keys for the next room; the rooms above and below peek in blurred, so one room's step is the pane's height (`paneH`), not the feed's. Scrolling past decides nothing. Save (or a double tap on the photo) is the heart (`useSaved`); "Not for me" hides a room, with Undo. Preferences and hidden rooms stay in the browser (`useDiscover`, where hidden rooms are still called `passed`). The match % and the must-haves are `lib/match.js`, which reads gender and Wi-Fi from a listing's own words and keeps the budget rule (no published rent = left out while a budget is set).
  - `ListingDetails` is the one room view (photo mosaic, sections, sticky price card); `RoomPage` wraps it. Grid cards show an area photo with its CC BY-SA credit; the room page shows owner photos, or the badged placeholders in `public/img/sample/` until there are any.
  - Nearby places: `server/places.js` serves `places` (our copy of OpenStreetMap shops and services, refreshed with `npm run fetch-places` in `server/`, monthly) and walking routes from FOSSGIS, asked by the server one per second and saved in `routes`. The browser never calls Overpass or FOSSGIS. `ListingDetails/Nearby.jsx` draws them.
  - Maps: `components/PinMap` (Leaflet, loaded with `React.lazy` so the home page never downloads it) shows a pin on the room page and places one in the listing form. `components/RoomsMap` is the home page's Map view (the List / Map switch in `Rooms.jsx`, also lazy): the current results as price chips ("Ask" when rent is not published), their schools, and a note counting the places not pinned yet. Distances come from `lib/distance.js`: pin to school when both are pinned (`SCHOOL_PINS` in `data/houses.js`), else the typed-in `distance_km`, else unknown. `App.jsx` runs listings through `withDistances` before anything reads `d`.
- `server/`: backend, Node 20+ + Hono + `pg` on local PostgreSQL 19 (database and user `dormnamo`; setup in `docs/specs.md#local-setup`).
  - `cd server && npm run dev` serves on http://localhost:8787. Secrets in `server/.env` (git-ignored; restart after changing it). Every server script loads it with `node --env-file=.env`, so they all fail to start without it.
  - `index.js` mounts the API and then serves the built `web/dist`, so in production one process serves both; in development Vite proxies `/api`. `auth.js` is Better Auth (`/api/auth/*`, roles incl. admin; Google only (any Google account whose email Google verified), email and password off, keys `GOOGLE_CLIENT_ID`/`GOOGLE_CLIENT_SECRET` in `.env`; a failed sign-in returns to `/?error=<code>`, read by `web/src/lib/authReturn.js`, which shows fixed text per code, never the URL's description), `listings.js` the listing routes, `messages.js` the chats (`/api/threads`, plus `/api/listings/:id/interest`) and blocking (`/api/blocks`), `reports.js` reports and the admin's decisions (`/api/reports`, plus a `/report` route on listings, threads and reviews), `account.js` your own account (`/api/me`, the one-time welcome step `POST /api/me/setup` that sets role and display name, name edits, profile picture upload to `dormnamo/avatars/<userId>`), `reviews.js` tenant reviews (only a student whose deal on the place was agreed; first names only; never mixed with the Google rating) and students' saved rooms (`/api/saved`; the page shows a count, never who), `schemas.js` the zod input schemas, `photos.js` Cloudinary signed uploads (max 5 per listing), `db.js` the `pg` pool.
  - The API speaks camelCase, the database snake_case; `listings.js` maps them through one `COLUMN` table, so add new columns there.
  - Photo files at Cloudinary: listing photos are public (`upload`); chat photos are private (`authenticated`, in `dormnamo/chats/<threadId>`) and reach the page only as addresses `photos.js` signs per request, so never send a chat photo's `publicId` to the browser. `npm run sweep-photos` lists files no listing or message uses (deleted listings, chats and accounts leave them), `-- --delete` removes them and also expires chat photos 6 months after a chat's last message (privacy page promise; the message stays as "Photo expired"). A photo message may therefore have no `publicId`.
  - New accounts: a first Google sign-in makes a `student` with `onboarded_at` empty, and `App.jsx` shows only `components/Setup` until `POST /api/me/setup` sets the role (once; never again) and name. A display name and picture are public on a landowner's listings (`owner` on each listing) and shown to chat partners, never on reviews. `sweep-photos` knows `dormnamo/avatars/`; any new Cloudinary folder must be added there too, or its files are never cleaned.
- Roles: setup accepts only `student` or `owner`, and `auth.js` refuses a role change through the API; `admin` is set by hand in the database. The admin's Review screen is a dialog opened from the header, not a route.
  - What the public sees: `LIVE` in `listings.js` is the one SQL condition for a visible listing (published and owner not suspended). `places.js` and "I'm interested" in `messages.js` reuse it; any new public query on listings must too. Reviews have the same kind of rule, `VISIBLE_REVIEW` (also exported from `listings.js`, not `reviews.js`; not removed by an admin, author not suspended); any query that shows or counts reviews must use it. Suspending an account (from a report, in `reports.js`) deletes its sessions, `auth.js` refuses new ones, and its direct chats go read-only. A block (`blocks`) closes direct chats the same way, through `closedFor` in `messages.js`; only the blocker is ever told it is a block.
  - Chats have no push: `web/src/hooks/useInbox.js` polls the thread list every 15 s and the open chat every 5 s, fetching only messages after the newest id. Because old rows are never refetched, every offer change posts a `system` message and `web/src/lib/offers.js` derives each offer's status from those; keep that pattern when adding chat state.
  - Migrations: numbered `server/sql/NNN_name.sql` (three digits, one past the highest), run by the owner with `psql -U dormnamo -d dormnamo -h localhost -f ...`. Never edit one that has run; fix forward with a new file.

No test runner yet (`server`'s `npm test` is the npm placeholder), and `server/` has no lint or build step: `web`'s `npm run lint` and `npm run build` are the only automated checks. Verify UI with Playwright (Chromium) at 1440, 1024, 390 and 360 px, with `web` dev server running. Any script that creates test accounts must delete them afterwards.

## Rules

- **Never invent rent.** No published rent is `null` and shows "Rate on request"; with a budget filter on, those listings are hidden, not guessed into range.
- **Distances are straight-line** from campus. Never call them walking distances. The one exception, approved by the owner: the route card on a room page shows a routed walk (FOSSGIS/OSRM along mapped streets) as "about N min walk · X m along mapped streets", always next to the straight line. Cards, filters and sorting stay straight-line.
- **Server is the authority.** The browser never talks to the database; the server checks login, ownership and every field with zod (`schemas.js`, via `@hono/zod-validator`). SQL always uses `$1` placeholders.
- **The privacy notice (`Privacy.jsx`) must stay true.** A change to what is stored or who can see it changes that page in the same commit.
- **No `dangerouslySetInnerHTML`.** Listing text comes from owners and outside sources.
- **No new libraries without the owner's approval.** Suggest options with a recommendation and trade-offs first. Frontend is `react` + `react-dom`, plus `leaflet` 1.9.4 for maps (approved; OpenStreetMap tiles, no React wrapper).
- **Listings come from `/api/listings`** (`USE_API = true` in `web/src/hooks/useListings.js`); the page shows `houses.js` first and keeps it whenever the API is slow or down, so it is never empty.
- **Look:** Apple-style restraint with the DormNamo blue and gold; Bricolage Grotesque headings, Figtree text, self-hosted. Gold marks the one main action per screen. No sideways scroll at 360 and 390 px. Keyboard and screen-reader support stays as built (dropdowns, dialog, moving strip). The strip has no pause button by the owner's choice; it eases to a stop under the mouse, keyboard focus and a press, and stands still under reduced motion. Keep all three.
- Don't commit or push unless asked.

## Traps already paid for

- **oxlint** rejects `set-state-in-effect` and `only-export-components`: derive state or reset it in the handler, and keep non-component exports in `src/lib/`.
- **Never give a modal `<dialog>` a `position`.** It lives in the top layer; a `position` drops it into document flow and the page scrolls to it.
- **Scroll resets on route change go in `useLayoutEffect`**, not `useEffect`, or the new page paints one frame at the old scroll position.
- **A sticky child needs a tall parent**: `align-items: start` on the column grid kills the sticky price card.
- **`aspect-ratio` plus `max-height` shrinks the width**; pin it with `width: 100%`.
- **Removing a pane from a scroll-snap list re-snaps it, sometimes to the top.** Discover pins the position in a `useLayoutEffect` after a hide or undo; do the same for any snapping list that loses items.
- **The photo viewer frame is a fixed size** (largest photo of the listing) so the arrows do not move under the pointer.
- Before deploy: `NODE_ENV=production` (otherwise Better Auth has no brute-force limit), HTTPS, the real domain in `trustedOrigins` and in the Google OAuth client (origin and `/api/auth/callback/google`), and the Google app published out of Testing.

## Agents

The owner names the agent to use; otherwise do the work directly. `frontend-dev` for `web/`, `backend-dev` for `server/`, `db-migrations` for `server/sql/`, `test-writer` for tests, `security-reviewer` to check a diff.
