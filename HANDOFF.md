# Handoff: Discover, the vertical room feed

Written for the next Claude Code session on `revamp`, and for Ralph reading it later. Picks up where
the session of 9 December 2026 stopped. Read `CLAUDE.md` first; this file covers only what that
file does not say.

## State

Branch `revamp`. Last commit `0fc48e6` (Discover). Maps, suspension, blocking, reviews, the home
page map and Discover are all committed. No migration for Discover: it stores nothing on the server
(a Save is the existing heart).

Migrations `001` to `015` have run. Ralph runs each new one with `psql` and says "done".

Database (as of 9 Dec, recounted at the end of the session): 2 real accounts (1 owner, 1 admin),
13 published listings and no drafts, 1 listing pinned, none owned, 494 places, 12 saved routes. Cloudinary
keys checked with `npm run sweep-photos`: both folders empty. Lint and build pass.

## Built 10 Dec 2026, not committed: Google-only sign-in and the welcome step

- **Google only.** Email and password are off (`auth.js`). Any Google account whose email Google
  verified may sign in (Ralph first wanted Gmail only, then chose all Google accounts). Better Auth
  carries no role through Google any more.
- **Welcome step** (`components/Setup`, `server/account.js`, migration `016_user_setup.sql`): a new
  account sees only this until it picks a role (once, locked after), a display name and a picture
  (Google's, uploaded to `dormnamo/avatars/<userId>`, or none). A landowner button pre-picks the role
  through `sessionStorage` `dn2:role-hint`. Edit profile in the header menu changes name and picture.
- **Where faces show:** header, chats (direct chats show the other person), and "Listed by" on a
  landowner's room page (`owner` on each listing). Never on reviews.
- **Failed sign-ins** come back as `/?error=<code>`; `lib/authReturn.js` shows fixed text per code and
  never the URL's description (a crafted link could otherwise write in the dialog).
- **Tested:** lint, build, the dialog, welcome step and Edit profile at 360 to 1440 px (with `/api/me`
  faked), the email routes refused, the new routes refuse guests and `role: "admin"`. **Not tested
  yet:** a real Google sign-in end to end (Ralph's first attempt never came back from Google: check
  Test users and the redirect URI), a real upload to `dormnamo/avatars`.
- `landownerralph@gmail.com` (an old test account, not a real Gmail) was deleted. Ralph's admin
  account had `emailVerified` set to true by hand so its Google sign-in joins it.

## What was built on 9 Dec: Discover

`#/discover`, the Discover tab in the header. How it works is in `CLAUDE.md` (the Discover line);
what follows is the why and the details that are not obvious from the code.

**From a card stack to a feed.** It started as a Tinder-style stack (drag right to like, left to
pass). Ralph asked for a TikTok-style vertical feed with an Apple look, following the UI and UX laws
in his Marksource slipbox (Apple HIG principles, Apple website tokens, laws of UI and UX). Two
choices Ralph made: split panes (photo on top, facts below, action rail on the right) rather than a
full-bleed photo, because most listings only have the three badged stock photos; and scrolling past
a room records nothing (a fast thumb must not lose a room). The old card stack is kept, outside git,
in `C:\Users\ralph\AppData\Local\Temp\claude\7463dc119886ab48\bda3a135-a4e0-4e04-adb3-40a2ef64d3ef\scratchpad\Discover-card-stack`.

**The pane.** Match % chip and "n of N" on the photo (the first room adds "swipe up" on touch,
"drag up" with a mouse), the "Example room · not this dorm" badge when there are no owner photos,
then name, type and area, price or "Rate on request", straight-line distance, up to three reasons
and how many details the owner has not confirmed. The rail: Save (the one gold action; red heart
once saved), Details, Not for me. A double tap on the photo saves and pops a heart; it never
un-saves. The last pane is an end screen (see Saved, show hidden places again, back to the top), or
"Nothing fits" with a way into Preferences.

**Moving.** Touch scrolls natively (scroll snap, `scroll-snap-stop: always`). A mouse drags the
feed: snapping is switched off during the drag (`is-dragging`) and comes back on `scrollend` or
after 600 ms; a quarter of a room or a flick (0.5 px/ms) moves one room, less springs back; the
click a drag ends with is swallowed so it never presses a button. Arrow keys, Page Up/Down and j/k
move one room. The up and down buttons that were beside the feed are gone (Ralph's choice).

**The blur.** The rooms above and below peek in by `--peek` (64 px; 36 px under 760 px of height,
22 px under 680 px), blurred 4 px, 80% opacity, scaled to 92% towards the middle room, and faded by
a mask at the feed's edges. A click on a peeking room brings it to the middle. Taken from a
screenshot of the old site's horizontal version; its "~4 min walk" wording was not copied.

**Hidden rooms.** "Not for me" adds the id to `passed` in `useDiscover` (localStorage) and shows a
"Hid X · Undo" pill until the student moves to another room. Saved rooms stay in the feed with the
heart filled.

## Open work on Discover

- [x] **Phone menu.** At 734 px and below the tab bar is hidden and the menu replaces it. It lacked
  Discover and Messages; it now lists the four tab-bar places in the same order, with `aria-current`
  on the current one. Checked by `menu.cjs` (54 checks, 390 / 360 / 1440 px) in
  `C:\Users\ralph\AppData\Local\Temp\claude\7463dc119886ab48\68fee261-63d2-44ee-903f-681cd77154d9\scratchpad\`.
- [x] **A guest on Messages, on a phone, is asked to sign in** (10 Dec 2026). A guest gets the
  `is-open` layout, so a phone shows the sign-in pane instead of an empty list. Wider screens unchanged.
- [x] Tested 10 Dec 2026 in Playwright's Chromium, Firefox and WebKit (Safari's engine) at 360, 390,
  1024 and 1440 px: home, map view, a room page, Discover (Not for me, Undo, arrow key), Messages as
  a guest, privacy. No page errors, no sideways scroll. Not tried on a real iPhone; touch swipes and
  `scrollend` there are still unchecked.
- [x] Committed in `0fc48e6`.

## Built earlier (committed)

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

- **Run migration 016** (`psql -U dormnamo -d dormnamo -h localhost -f server/sql/016_user_setup.sql`).
  Until it runs, `/api/me` fails for anyone signed in, so the site treats them as a guest.
- **Finish one Google sign-in** as admin, then one new account through the welcome step.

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
- [x] Nearby places as icon pins (one icon per kind in `lib/nearby.js`), and a "Full map" dialog
  (10 Dec 2026, not committed): big map, chips, route card and every place nearest first, over the
  blurred page (reuses `.pv` from the photo viewer). A pin or a place in the list opens it too
- [ ] Pin the 13 imported places (Ralph)
- [x] Map of all listings on the home page: a List / Map switch beside Sort (`components/RoomsMap`),
  price chips for pinned results, a note counting the unpinned ones. Fills in as places get pins
- [x] Tenant reviews (verified tenants only: an agreed deal in a DormNamo chat; overall plus water,
  quiet, landlord, walk; landowner reply; reportable, takedown hides it) and the "Saved by students"
  count (students' hearts stored on the account). Migration `014`, `server/reviews.js`
- [ ] The 13 Google Maps places cannot get tenant reviews until a landowner takes one over

**Discover**
- [x] Reachable from the phone menu (Messages added there too)
- [x] Vertical feed, one room per screen (scroll snap): swipe up, mouse drag or arrow keys;
  scrolling past decides nothing. Save (= the heart, or double-tap the photo), "Not for me" hides with
  Undo; a Saved tab; blurred neighbours peeking in; preferences (school, straight-line distance,
  budget, type, who it is for, nice-to-haves) with must-haves and a match %. Ported from the old site's design, without its "walking distance" wording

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
- [x] Chat photos expire 6 months after a chat's last message (Ralph's choice, 10 Dec 2026):
  `npm run sweep-photos -- --delete` marks them `expired` and deletes the files; the chat shows
  "Photo expired"; the privacy page says so. Still nothing runs it on a schedule (see below)

**Gaps and routine**
- [x] Cloudinary cleanup, privacy notice, distances from every school, school names checked
- [x] Privacy contact address: Ralph's Gmail for now. Swap `CONTACT` in `Privacy.jsx` for a project address
  before launch
- [ ] `npm run fetch-places` monthly and `npm run sweep-photos` now and then, both in `server/`;
  nothing runs them on a schedule
- [x] The 10-reports-a-day limit: tested 9 Dec 2026 (rolling 24 h, all kinds together, the dialog says so).
  Counted before the insert, so a burst could in theory let one or two extra through; not worth a lock
- [ ] Before deploy: `NODE_ENV=production`, HTTPS, 2-step verification on the admin's Google account
  (sign-in is Google only since 10 Dec 2026), the real domain in the Google OAuth client (origin and
  `/api/auth/callback/google`) and the Google app published out of Testing
- [ ] Also before deploy (found 9 Dec 2026, not built): `trustedOrigins` in `auth.js` lists only localhost,
  so sign-in fails on a real domain (read it from `.env`); no `start` script (`node index.js` with
  `NODE_ENV=production`); `secureHeaders` from Hono; rate limits behind the host's proxy need the real
  client IP; one `npm run monthly` for `fetch-places`, `sweep-photos` and photo expiry. Host not chosen
  (Railway suggested).

**Suggested order:** Ralph's pins, then a look on a real iPhone. Deploy is parked until Ralph decides to go live.

## Tests

No test runner. Checks are Playwright scripts in temporary scratchpads, which a cleanup will wipe;
moving them into the repo is Ralph's call.

- Playwright is installed in
  `C:\Users\ralph\AppData\Local\Temp\claude\7463dc119886ab48\e10a5e15-bbab-4559-9f32-e36f441952af\scratchpad\`
  (scripts require it by that full path).
- This session's scripts: `maps.js`, `nearby.js`, `form-widths.js`, `suspend.js` in
  `C:\Users\ralph\AppData\Local\Temp\claude\7463dc119886ab48\651db484-f288-4303-a765-958cc8600e6e\scratchpad\`.
- Last results, all passing: pins and pin picker 55, nearby places and routes 73, suspension 37.
- Discover scripts (9 Dec): `shot.cjs` (four widths, no sideways scroll, arrow key, hide and Undo),
  `drag.cjs` (mouse drag, spring-back, flick, a drag from Save does not save), `mid.cjs` (blurred
  neighbours, click a peek), `end.cjs` (double tap, end screen) in
  `C:\Users\ralph\AppData\Local\Temp\claude\7463dc119886ab48\bda3a135-a4e0-4e04-adb3-40a2ef64d3ef\scratchpad\`.
  They save and hide as a guest (localStorage) and undo both; no accounts.

Conventions that matter:

- Test accounts use `mt.<role>.<time>@example.com` and are deleted in a `finally` block; their
  listings, chats, reports and routes go with them (cascades).
- Making a test admin or cleaning up needs the database: write a throwaway `server/_maptest.mjs`
  (imports `./db.js`, run with `node --env-file=.env`) and delete it after the run.
- A listing created through the API after sign-in is not in the page's "My listings" until a reload.
- Check at 1440, 1024, 390 and 360 px, and that 360 and 390 have no sideways scroll.

## Traps found this session

- Discover: a pane is shorter than the feed (the neighbours peek in), so every scroll sum uses
  `paneH`, never `clientHeight`. Taking a pane out re-snaps the list, sometimes to the top: the
  position is pinned in a `useLayoutEffect` after a hide or Undo (also in `CLAUDE.md`).
- Discover: the edge mask on the feed hides anything drawn at its edges, an outline included, so
  keyboard focus outlines the middle card instead of the feed.

## Traps found earlier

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
