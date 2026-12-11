# DormNamo specification

DormNamo helps students find a room near MSU-IIT in Iligan City and helps landowners list one. This spec covers the rebuild on the `revamp` branch: what the site does, how it is built, and the order the work happens in. The original site stays on `main` and is not changed by this work.

Status: in development. The home page is built in Vite + React (`web/`) and reads the 13 listings from the database through `/api/listings`, falling back to `web/src/data/houses.js` when the server is down.

## Core actions

Every feature serves one of these. A feature that serves none waits.

| # | Action | Who | Status |
| --- | --- | --- | --- |
| 1 | Find a room by budget, type, distance and must-haves | Student | Built on `data.js`; moving to the database |
| 2 | See a listing's details and contact the owner | Student | Details dialog built; contact is a phone link |
| 3 | Save rooms to come back to | Student | Built in `localStorage`; moves to the database after logins |
| 4 | List a place | Landowner | API built (`POST /api/listings`); no page for it yet |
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

production:
  browser ──> Hono server ──> /api/*  JSON API ──> PostgreSQL
                 └─ everything else: the built page from web/dist
```

In development two programs run: Vite serves the page and Hono serves the API. Vite forwards every `/api` request to Hono (`web/vite.config.js`), so the page calls `fetch("/api/listings")` exactly as it will in production.

For production, `npm run build` in `web/` writes plain HTML, CSS and JavaScript to `web/dist`, and `server/index.js` serves that folder after the API routes. One origin serves both, so login cookies work without CORS. Only files inside `web/dist` are served, so `server/.env` is never reachable.

| Part | Choice | Why |
| --- | --- | --- |
| Frontend | React 19 with Vite, JavaScript (JSX), no TypeScript | Each part of the page is one component; Vite reloads instantly and builds a small bundle |
| Frontend libraries | `react` and `react-dom` only | Plain CSS, no router or UI kit; new libraries are approved first |
| Linting | oxlint, from the Vite template | `npm run lint` in `web/` |
| Web server | Hono on Node (`@hono/node-server`) | Small, with CORS, body limits and upload parsing built in |
| Database driver | `pg` (node-postgres) | The standard driver; Better Auth uses its pool directly |
| Database | PostgreSQL 19, local | Installed and running as a Windows service |
| Logins | Better Auth, Google only (any Google account with a verified email), cookie sessions | Stores its tables in the same PostgreSQL |
| Input checks | zod via `@hono/zod-validator` | Every request is checked before it reaches the database |
| Photos | Cloudinary, free plan | Free without a card, resizes and serves worldwide. No npm package: the upload is signed with Node's own `crypto` |
| Migrations | Numbered `.sql` files in `server/sql/` | Every statement is visible; no extra tool |

## Data model

![DormNamo database schema](schema.svg)

The database holds, by migration: `listings` (`001`, `002`, then `owner_id` and `status` in `005`), Better Auth's `user`, `session`, `account` and `verification` (`004`), `listing_photos` (`006`), the review note (`007`), the Messages tables `threads`, `thread_members`, `messages` and `dm_keys` (`008`), `reports` (`009`), and tenant groups (`010`: one group per listing, plus `joined_at`). Saved hearts are not in the database: they stay in the browser. The diagram may lag the migrations; column-by-column detail is in [schema.md](schema.md), which is kept current.

### `listings` (exists, migrations `001` and `002`)

| Column | Type | Notes |
| --- | --- | --- |
| `id` | `serial` primary key | |
| `name` | `text`, required | |
| `area` | `text` | Barangay or street, e.g. "Tibanga" |
| `type` | `text`, required | One of Dormitory, Boarding house, Apartment |
| `distance_km` | `numeric(4,2)` | Straight-line from the campus of `school` |
| `rent` | `integer`, > 0 | Pesos per month; `NULL` when not published |
| `rating` | `numeric(2,1)` | From Google Maps |
| `created_at` | `timestamptz` | Set by the database |
| `rating_count` | `integer` | Google review count (`rc` in `houses.js`) |
| `contact` | `text` | Phone number (`c`) |
| `amenities` | `text[]` | List, never null (`am`) |
| `school` | `text` | Defaults to MSU-IIT (`s`) |
| `description` | `text` | The listing's own words (`ds`) |
| `maps_url` | `text` | Google Maps link (`map`) |

Since `005`, listings also have `owner_id` (who may edit it) and `status` (`draft`, `pending`, `published`), so a landowner's listing is checked before students see it. `007` adds `review_note`, the admin's reason when a listing is sent back.

### The other tables

See [schema.md](schema.md): accounts (Better Auth), `listing_photos`, the Messages tables and `reports`.

### Migration rules

- One numbered file per change: `001_listings.sql`, `002_listing_details.sql`, and so on.
- A file that has run is never edited. Fix forward with a new file.
- Run as the `dormnamo` user, so it owns the tables: `psql -U dormnamo -d dormnamo -h localhost -f server/sql/00X_name.sql`.

## API

The full contract (inputs, outputs, errors, JSON shapes) is in [api.md](api.md); the tables are in [schema.md](schema.md). This is the summary.

| Method and path | Status | Returns |
| --- | --- | --- |
| `GET /api/health` | Built | `ok` once the database answers; an error otherwise |
| `GET /api/listings` | Built | Published listings as JSON, in id order |
| `GET /api/listings/mine` | Built | The signed-in owner's own listings, any status |
| `GET /api/listings/pending` | Built | The admin's queue: everything waiting to be checked |
| `POST /api/listings/:id/publish` | Built | Admin approves a listing, so students see it |
| `POST /api/listings/:id/photo-signature` | Built | Permission to upload one photo to that listing's folder |
| `POST /api/listings/:id/photos` | Built | Records a photo Cloudinary accepted |
| `DELETE /api/listings/:id/photos/:photoId` | Built | Takes a photo off a listing |
| `POST /api/listings` | Built | Creates a listing as `pending`; owner login required |
| `PATCH /api/listings/:id` | Built | Owner of that listing, or an admin |
| `/api/auth/*` | Built | Better Auth sign-up, sign-in, sign-out |
| `GET /api/me` | Built | Who is signed in, or `null` |
| `/api/threads`, `/api/threads/:id/...` | Built | Chats: list, messages, offers, cancelling a deal, the tenant group |
| `POST /api/listings/:id/interest` | Built | Opens (or reopens) the chat about a place |
| `POST /api/listings/:id/report`, `POST /api/threads/:id/report` | Built | Reports a listing or a chat |
| `GET /api/reports`, `POST /api/reports/:id/resolve` | Built | The admin's reports: close, or take a listing down |
| `GET`, `PUT`, `DELETE /api/saved` | Not planned now | Hearts stay in the browser (see the privacy notice) |

The server sends `camelCase` keys and real numbers, and errors as `{ "error": "..." }` with a matching status code.

## Frontend

The home page lives in `web/` as a Vite + React app. It looks and behaves the same as the old static page (`index.html`, `shared/css/home.css`, `shared/js/home.js`), which stays until the React version is accepted. For a plain-language tour, see [frontend-explained.md](frontend-explained.md).

### Component map

```
App                  which page to show, and the state the pages share
├─ Header            logo, segmented nav, "List your place", menu   (every page)
│
├─ home  (#/ or no hash)
│  ├─ Hero           headline and subhead
│  │  ├─ SearchBar   Where, Budget, Room type (three Dropdowns) and Search
│  │  └─ Strip       moving band of listing names, each a link to its room
│  └─ Rooms          heading, results count, Sort (a Dropdown), card grid, empty state
│     ├─ Filters     search box, Near (a Dropdown, "Any school" first), Distance and
│                    Max price sliders, type and must-have chips
│     └─ RoomCard    one card per listing; "View details" is a link, not a button
│
├─ room  (#/room/<id>-<name>)
│  └─ RoomPage       a way back, the listing, a way back again; says so plainly when
│                    the id is unknown, and waits for the API before saying it
│     └─ ListingDetails   one listing in full, reused by every room. Name and the
│                    Share and Save actions, then the photo mosaic, then the facts.
│                    From 900px the price and the one action sit in a card that
│                    sticks beside them.
│                    └─ Gallery   the photos; arrows, dots and a counter appear only
│                                 when the owner added more than one
│                    "I'm interested · Message" opens a chat; "Report this listing"
│                    opens Report. Sections not built yet carry a "Coming soon" tag.
│
├─ messages  (#/messages, #/messages/<id>)
│  └─ Messages       chat list and the open chat; polls every 15 s (list) and 5 s (chat)
│     └─ OfferCard, OfferForm   an offer of rent and move-in date, and its answer;
│                    an agreed deal shows a banner with the tenants' group and Cancel
│
├─ privacy  (#/privacy)
│  └─ Privacy        the privacy notice; must match what the code stores
│
├─ AuthDialog        sign in / create an account, and the student-or-landowner choice
├─ MyListings        the owner's own places, any status
│  └─ ListingForm    "Add your property": the fields POST /api/listings accepts
│  └─ PhotoStrip     the photos of one listing, with add and remove
├─ Review            the admin's tabs: Waiting (approve or send back with a note)
│                    and Reports (ReportList; a reported chat shows its transcript)
├─ Report            the report dialog: a reason and an optional note
├─ OwnerBand         the navy landowner band
└─ Footer            footnotes and links
```

`Dropdown` is one reusable component, used five times. `Icon` draws the line icons.

### The landowner's path

The header menu, the navy band and the dialogs are one route, so a landowner never has to look for the way in.

1. A guest presses "List your place" or the band's button, and `AuthDialog` opens on "create an account" with the landowner card chosen.
2. A signed-in landowner sees "My listings" in the menu, and the band's button opens the same dialog.
3. `MyListings` shows their places with a status chip: Live, Waiting to be checked, or Draft. "Add a place" swaps the dialog to `ListingForm`.
4. Saving POSTs the listing, which comes back `pending`, goes to the top of the list, and shows "Saved. It goes on the site once it has been checked."

An admin also sees "Review and reports" in the menu. The Waiting tab lists every `pending` place with enough of it to judge: "Approve and publish" makes it live, and sending it back returns it to `draft` with a note its owner reads in My listings. The public grid fetches again straight after, so an approved place appears without a reload. The Reports tab holds what students and landowners reported; one decision (close, or take the listing down) settles every open report on the same listing or chat.

A student account has no "My listings" row; the band offers them a landowner account instead. The form never fills a price in: left blank, the rent is `null` and the listing says "Rate on request". The city line is fixed text, since every listing is in Iligan, and Area is free text with suggestions taken from the areas already in the data, because no barangay list has been checked yet. Plans and payment are not in the form: there is no billing to attach them to.

### Where state lives

| State | Lives in | Why there |
| --- | --- | --- |
| `filters`: search, near, max price, types, must-haves, sort | `App` | The hero writes it and Rooms reads it |
| `search`: the hero's three menus before Search is pressed | `App` | "Show all rooms" in Rooms resets it |
| `searchText`: what is in the search box | `App` | The box updates at once; `filters.q` follows 150 ms after typing stops |
| `route`: which page the address bar asks for | `useRoute` | Read from the hash, so a link can be shared and Back works |
| Saved hearts | `useSaved`, `localStorage` key `dn2:saved` | Survives a reload; moves to the database after logins |
| Listings | `useListings` | One place to switch from `houses.js` to the API |
| Who is signed in | `useAuth` | The header, both dialogs and the band all need it |
| The owner's own listings | `useMyListings` | Kept with the user id they belong to, so signing in as someone else never shows the last person's places |
| The admin's queue | `useReview` | Only fetched for an admin; approving removes the row from it |
| `authMode`, `mineOpen`, `reviewOpen`: which dialog is open | `App` | The header, the band and the dialogs all open them |
| Open or closed: menu, dropdowns, phone filter panel, strip pause | The component itself | Nothing else needs it |

The rules (matching, sorting, the budget rule, the empty-state hint) are pure functions in `web/src/lib/filters.js`, with no React in them, so they are easy to test.

### Data flow

`useListings()` returns `{ listings, ready, reload }`. `ready` turns true once the API has answered or failed, so a room page never says "that room is not here" while it is still loading. It shows `HOUSES` from `web/src/data/houses.js` straight away, then fetches `/api/listings` with a two-second timeout, converts each row to the short keys the components read, and keeps `HOUSES` on any failure. `reload()` fetches again, which is what an admin's Approve calls so the new place appears at once.

Pages are chosen by the hash in the address bar, read by `web/src/hooks/useRoute.js`: nothing (or `#/`) is the home page, `#/room/<id>-<name>` is one listing. The hash is used instead of a real path because a real path needs the server to answer every URL with `index.html`; a hash never reaches the server, so links work anywhere, including static hosting. The id comes first so the words after it can change without breaking old links. `roomHref(listing)` builds the link and `go(href)` follows one from code.

`App` passes the listings and `filters` down as props. `Rooms` runs `filterAndSort(listings, filters)` on every render and draws the cards. Changes travel back up through callbacks such as `onFilter({ near: "MSU-IIT" })`.

### On a phone

Checked at 390, 360 and 320 px. 320 is the floor (old budget Android), 360 the width to make look right, since that is what most students carry.

- **The header is one row, 56 px.** The tab bar is hidden below 735 px: it cost a second row of a small screen, and two of its four tabs did nothing. The menu beside it already lists every destination.
- **Cards are shorter.** The photo is 150 px instead of a 16:10 block, and the padding is tighter, so three cards fit a screen instead of one and a half. Comparing two places no longer needs a scroll between them.
- **Everything a thumb uses is at least 44 px.** The one deliberate exception is the photo credit link, at 24 px: it is an attribution, not an action, and a 44 px pill would cover the picture.
- **Filters, the result count and the sort menu sit in one band** with a hairline under it, so the controls read as one group and the cards start cleanly.
- **A room is a page, not a dialog.** A dialog cannot be linked, shared in a group chat, or closed with Back. One `ListingDetails` serves every dorm; the id in the address picks which.
- The licence credit on an area photo never goes, at any width.
- **Two kinds of photo, two jobs.** A card shows an area photo, because a card is about where the place is; it keeps its CC BY-SA credit. A room page shows the room, so its mosaic holds only the owner's photos, or, until they upload any, three examples from `web/public/img/sample/`. The first tile carries an "Example room · not this dorm" badge. Examples are placeholders, so they carry no credit line.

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
   BETTER_AUTH_URL=http://localhost:8787
   BETTER_AUTH_SECRET=a-long-random-string
   CLOUDINARY_CLOUD_NAME=from-the-cloudinary-dashboard
   CLOUDINARY_API_KEY=from-the-cloudinary-dashboard
   CLOUDINARY_API_SECRET=from-the-cloudinary-dashboard
   GOOGLE_CLIENT_ID=from-the-google-cloud-oauth-client
   GOOGLE_CLIENT_SECRET=from-the-google-cloud-oauth-client
   GROQ_API_KEY=from-the-groq-console
   ```

   Every key after `BETTER_AUTH_SECRET` is optional for running the page. Without the
   Cloudinary keys the photo routes answer 503; without the Google keys nobody can sign in;
   without the Groq key Namo reads questions with its word rules only. The rest of the site
   works as normal in each case.
3. Run the migrations in `server/sql/` in order.
4. Install once: `npm install` in `server/`, then again in `web/`.
5. Run two terminals:
   - `server` → `npm run dev`: the API on `http://localhost:8787`
   - `web` → `npm run dev`: the page on `http://localhost:5173` (open this one)

The page also works with the server stopped: it falls back to `houses.js`. Before committing, run `npm run lint` and `npm run build` in `web/`.

## Milestones

| # | Milestone | Done when | Status |
| --- | --- | --- | --- |
| 1 | Server and database talk | `/api/health` says `ok` | Done |
| 2 | Listings table and endpoint | `/api/listings` returns the test dorm | Done |
| 3 | Full listing columns | Migration `002` runs | Done |
| 4 | Real data imported | The 13 places are in the database; the test dorm is gone | Done |
| 5 | Home page reads the API | A dorm added only in psql shows on the page; with the server stopped the page still works | Done |
| 6 | Logins | A landowner can sign up and sign in | Done: Better Auth (`004`), sign-in dialog and avatar menu; tested in the browser |
| 7 | Landowners add listings | A signed-in owner creates a listing; someone else cannot edit it | Done: `005`, zod rules, the "Add your property" form, and the admin's review queue |
| 8 | Photos | Upload with a size limit; the credit stays visible | Done: `006`, Cloudinary, up to 5 per listing |
| 9 | Messages | A student and a landowner chat about a place and agree a deal | Done: `008`, interest, chats, offers, cancelling a deal |
| 10 | Reports and moderation | Anyone can report a listing or chat; an admin decides | Done: `009`, the Report dialog, the Reports tab |
| 11 | Tenant groups | Students who agreed a deal share a group with the landowner | Done: `010`; a new tenant sees the group from the day they join |
| 12 | Privacy and clean-up | The privacy notice matches the code; unused photos are removed | Done: `#/privacy`, photo files deleted with their row, `npm run sweep-photos`. Contact address still empty |
| 13 | Map and per-school distances | Distances measured from each school, shown on a map | Not started: needs a map library approved first |
| 14 | Deploy | The site is public over HTTPS | Not started |

Each milestone ends with a check at desktop and 360 px and a commit to `revamp`.

## Open questions

- **Review before publishing.** Built as "an admin approves it", with send-back and a note. Still missing: a softer rule so small edits (rent, phone) stay live while only big ones go back for checking.
- **Photo cost.** The free Cloudinary plan is 25 credits a month, shared between storage, bandwidth and transforms. At roughly 300 KB a photo that is thousands of photos, but busy months need watching.
- **Distance.** The form does not ask for it, so an owner's listing has no `distanceKm` and the card says "Near" its school instead of a number; the Distance filter hides those places rather than guessing. Measuring it from a map pin is milestone 13.
- **Schools.** The Near list (MSU-IIT plus five Iligan colleges, in `houses.js`) needs checking against the real names.
- **Blocking.** One person cannot yet block another in Messages; reports are the only tool.
- **Hosting.** Where the server and database live once the site is public (for example Railway, Render or Fly for the server and Neon for PostgreSQL).
- **The "Wi-Fi" filter.** One listing says "Wi-Fi hotspot", and the filter needs an exact match. Loosen it to "contains Wi-Fi", or tidy the data during the import.
