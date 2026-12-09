# Handoff: maps, nearby places and account suspension

Written for the next Claude Code session on `revamp`, and for Ralph reading it later. Picks up where
the session of 8 and 9 December 2026 stopped. Read `CLAUDE.md` first; this file covers only what that
file does not say.

## State

Branch `revamp`. Last commit `593efb3` (maps: pins, nearby places, walking routes). **Not committed
yet:** the six school locations, account suspension (migration `013`), their privacy page and doc
changes, and this file. Ralph asks before anything is committed; one commit for all of it reads
"Add account suspension and set the school locations".

Migrations `001` to `015` have run. Ralph runs each new one with `psql` and says "done".

Database: 2 real accounts (1 admin), 14 published listings and 1 draft, 1 listing pinned, 494
places, 12 saved routes, no chats, no reports, nobody suspended. Lint and build pass.

## What was built this session

Route by route in `docs/api.md`, table by table in `docs/schema.md`.

**Pins** (`011`). Listings have `lat`/`lng`; the API speaks `location: { lat, lng } | null`, only
inside a box around Iligan (`schemas.js`). The listing form has a pin picker (`components/PinMap`,
Leaflet 1.9.4, OpenStreetMap tiles, lazy-loaded). Click drops the pin and zooms to street level,
drag moves it, "Pin the centre" is the keyboard way. An admin's "My listings" also shows the places
with no owner, so the 13 imported ones can be pinned; an admin's edit goes live at once.

**Distances from every school.** `lib/distance.js`: pin to school when both are pinned, else the
typed-in `distance_km` for the listing's own school, else unknown (hidden by the Distance slider).
`SCHOOL_PINS` in `data/houses.js` holds the six campus centres from OpenStreetMap outlines, each with
its OSM id in a comment. St. Michael's uses the city-proper campus (`way/1051458152`); a second
outline near MSU-IIT is `way/848236277`.

**Nearby places and walks** (`012`, `server/places.js`, `ListingDetails/Nearby.jsx`). A pinned room
page shows "Location and nearby places": coloured dots, chips per kind (also the legend), the nearest
of each kind sorted by distance, and a route card. Places are our own copy of OpenStreetMap, refreshed
by `npm run fetch-places` (Overpass asks public sites not to query it live). Walks come from FOSSGIS's
router, asked by our server at most once a second and saved per listing and place; a moved pin gets a
fresh route. Only published, pinned listings, and only places within 1 km. The route card is the one
place a walking distance appears, always beside the straight line (rule in `CLAUDE.md`).

**Account suspension** (`013`, `reports.js`, `Review/ReportList.jsx`, `Review/SuspendedList.jsx`).
From a report, an admin suspends the listing's owner or a person in the chat (never an admin, never
someone outside the report), with a reason the person sees when they try to sign in. Suspending
deletes their sessions; `auth.js` refuses new ones (`session.create.before`). Their listings keep
their status but leave every public query (`LIVE` in `listings.js`, also used by `places.js` and
"I'm interested"). A direct chat with them is read-only: messages, offers and offer answers are
refused, cancelling an agreed deal still works. The desk's Suspended tab lists them and lifts a
suspension, which brings everything back unchanged.

**Smaller changes.** "Get directions" is a text link like Share and Save. The Landowner section is
gone from the room page (the price card covers it). The mouse wheel zooms both maps (Ralph's choice
over Ctrl + scroll). The privacy page says pins are public, what OpenStreetMap and FOSSGIS see, and
that a suspension reason is kept and shown to the person.

## Decisions Ralph made

- Leaflet 1.9.4 with OpenStreetMap tiles; no React wrapper. Google Maps can come later if there is
  revenue: it would mean rewriting `PinMap`, calling Google Places live instead of keeping `places`,
  and dropping the saved `routes` (Google's terms forbid keeping its data). Paid OSM-based services
  (MapTiler, Stadia, Geoapify) are the cheaper middle step.
- Routed walking distance is allowed on the route card only.
- "Open now" was left out: only about 1 in 10 places have hours on OpenStreetMap, and parsing them
  needs another library.
- Admin suspension first; user-to-user blocking later.

## Waiting on Ralph

- **The 13 listing pins.** None of the imported places are on OpenStreetMap. Sign in as admin,
  Landowners, each one says "No pin on the map yet". Do not copy coordinates from Google Maps.
- **Privacy contact.** Set to Ralph's Gmail for now; swap it for a DormNamo project address before
  the site is public.
- **St. Michael's campus: confirmed 9 Dec 2026.** `way/1051458152` is the main campus: Quezon Avenue,
  Poblacion, official name "Saint Michael's College of Iligan", the school's website, founded 1915. The
  San Miguel outline (`way/848236277`) has only a name and a street. Keep the current pin.

## Feature checklist

Ralph's original list of pages, checked against the code.

**Search results (home)**
- [x] Search bar, price, room type and distance filters; Near with six colleges
- [x] Minimal filter panel, listing cards

**Listing detail**
- [x] Photo gallery, description, price, "I'm interested · Message", report button
- [x] Room page map and pin picker
- [x] Nearby places with walking routes
- [ ] Pin the 13 imported places (Ralph)
- [x] Map of all listings on the home page: a List / Map switch beside Sort (`components/RoomsMap`),
  price chips for pinned results, a note counting the unpinned ones. Fills in as places get pins
- [x] Tenant reviews (verified tenants only: an agreed deal in a DormNamo chat; overall plus water,
  quiet, landlord, walk; landowner reply; reportable, takedown hides it) and the "Saved by students"
  count (students' hearts stored on the account). Migration `014`, `server/reviews.js`
- [ ] The 13 Google Maps places cannot get tenant reviews until a landowner takes one over

**Sign up, Landowners, Admin**
- [x] Sign-up with a role choice, log-in
- [x] Add and edit forms, photos, drafts, submit for review, sent-back notes
- [x] Delete a listing (asks first; takes its photos, chats and reports with it)
- [x] Review queue, Reports tab, account suspension with a Suspended tab
- [x] User-to-user blocking in Messages (`015`): direct chats only, both ways read-only, the blocked
  person is not told; "Blocked people" at the foot of the chat list

**Messages**
- [x] Phases 1 to 3: chats, offers, tenant groups, cancelling a deal; read-only with a suspended person
- [x] Phase 4: photos (private, signed Cloudinary addresses) and a small emoji picker (hidden on phones)
- [x] Chat photos stored smaller: 1280 px, JPEG 0.75, capped by Cloudinary too (a signed incoming
  transformation); the bubble loads one 640 px copy, "full size" is the stored file
- [ ] Delete chat photos some months after a chat's last message (with deploy prep: needs a scheduler
  and a line on the privacy page)

**Gaps and routine**
- [x] Cloudinary cleanup, privacy notice, distances from every school, school names checked
- [x] Privacy contact address: Ralph's Gmail for now. Swap `CONTACT` in `Privacy.jsx` for a project address
  before launch
- [ ] `npm run fetch-places` monthly and `npm run sweep-photos` now and then, both in `server/`;
  nothing runs them on a schedule
- [x] The 10-reports-a-day limit: tested 9 Dec 2026 (rolling 24 h, all kinds together, the dialog says so).
  Counted before the insert, so a burst could in theory let one or two extra through; not worth a lock
- [ ] Before deploy: `NODE_ENV=production` (without it Better Auth has no brute-force limit), HTTPS,
  a strong admin password
- [ ] Also before deploy (found 9 Dec 2026, not built): `trustedOrigins` in `auth.js` lists only localhost,
  so sign-in fails on a real domain (read it from `.env`); no `start` script (`node index.js` with
  `NODE_ENV=production`); `secureHeaders` from Hono; rate limits behind the host's proxy need the real
  client IP; one `npm run monthly` for `fetch-places`, `sweep-photos` and photo expiry. Host not chosen
  (Railway suggested).

**Suggested order:** Ralph's pins. Deploy is parked until Ralph decides to go live.

## Tests

No test runner. Checks are Playwright scripts in temporary scratchpads, which a cleanup will wipe;
moving them into the repo is Ralph's call.

- Playwright is installed in
  `C:\Users\ralph\AppData\Local\Temp\claude\7463dc119886ab48\e10a5e15-bbab-4559-9f32-e36f441952af\scratchpad\`
  (scripts require it by that full path).
- This session's scripts: `maps.js`, `nearby.js`, `form-widths.js`, `suspend.js` in
  `C:\Users\ralph\AppData\Local\Temp\claude\7463dc119886ab48\651db484-f288-4303-a765-958cc8600e6e\scratchpad\`.
- Last results, all passing: pins and pin picker 55, nearby places and routes 73, suspension 37.

Conventions that matter:

- Test accounts use `mt.<role>.<time>@example.com` and are deleted in a `finally` block; their
  listings, chats, reports and routes go with them (cascades).
- Making a test admin or cleaning up needs the database: write a throwaway `server/_maptest.mjs`
  (imports `./db.js`, run with `node --env-file=.env`) and delete it after the run.
- A listing created through the API after sign-in is not in the page's "My listings" until a reload.
- Check at 1440, 1024, 390 and 360 px, and that 360 and 390 have no sideways scroll.

## Traps found this session

- `.ld-sec a:not(.btn, .ld-act-link)` styles plain links in a room page section. A new action link
  needs that class or it turns into a blue block.
- Leaflet stacks panes up to z-index 1000: `.map-box` has `isolation: isolate` so the map never
  draws over the header. Its default marker images break under Vite; pins are CSS `divIcon`s.
- A Leaflet `divIcon`'s `html` is raw HTML: put only our own constants in it (colours), and names in
  the marker's `title`.
- A Hono route param with a slash needs a pattern: `/route/:placeId{.+}` for `node/123`.
- Overpass and FOSSGIS want a `User-Agent` naming the site; never put Ralph's details in it.
  Overpass sometimes answers 502; retry after a few seconds.
- After a suspension, `useReports` fetches the reports again: the same person may be on another open
  report, which must stop offering "Suspend…".
- CRLF line endings: some files are CRLF. A scripted exact-match edit must normalise them first.
