# Handoff: Namo, the taste neuron, and the legal pages

Written for the next Claude Code session on `revamp`, and for Ralph reading it later. Picks up where
the session of 11 December 2026 stopped. Read `CLAUDE.md` first; this file covers only what
that file does not say.

## State

Branch `revamp`. Last commit `697e910` (Namo and the taste neuron). Uncommitted: the welcome step's
preferences screen (`components/PrefsFields`, Setup, Discover's `Prefs.jsx`), skeleton loading
(`components/Skeleton`), and everything under "Built 11 Dec 2026" below. Lint and build pass. No new
migration: still `001` to `016`, all run. Groq is connected (`GROQ_API_KEY` in `server/.env`).

Database: 3 Google accounts (Ralph's admin and two test students), 13 published listings (none
owned, **all 13 pinned** by Ralph on 11 Dec), 494 places, no chats, no saves.

## Built 11 Dec 2026 (uncommitted)

1. **"Back to all rooms" scroll** (`keepHomeScroll` in `useRoute.js`, read in `App.jsx`): leaving home
   by a link writes `scrollY` into that history entry; Back and Forward restore it instantly. The
   browser's own restore landed near the bottom of Rooms: Chrome's scroll anchoring holds the footer
   still while the shorter room page is swapped out, then `scroll-behavior: smooth` glides back.
   Checked at 1440, 1024, 390 and 360 px with the foot button, the top link and the browser's Back.
2. **Privacy page revised** against the code and Groq's own docs: sign-ins keep an IP address and
   browser name (Better Auth's `session` table); Groq's default is to log for up to 30 days, so the
   page now rests on Zero Data Retention, which Ralph turned on (no training claim: unverified);
   account deletion is by email (no route); authors can delete their own reviews. Regrouped by where
   data lives: server, browser, outside services, Namo.
3. **Terms of service** (`components/Terms`, `#/terms`): footer link, an "agree" line in the sign-in
   dialog (its links close the dialog), and both legal pages render even during account setup.
   Operator, contact and dates are in `web/src/lib/legal.js`. Defaults Ralph has not confirmed: his
   full name as operator, under-18s with a guardian's permission, the courts of Iligan City.
4. **Expired sign-ins** are deleted by the server at start and every hour (`dropExpiredSessions` in
   `server/index.js`); the privacy page says so.
5. **Crisis line** (`guard`, `lib/ask.js`): 1553 is a landline short code, so the reply now leads with
   NCMH's mobile numbers, 0917 899 8727 (Globe/TM) and 0919 057 1553 (Smart/TNT). Checked against
   the DOH notice (PIA, Oct 2025) and NCMH's pages; ncmh.gov.ph refused automated reads.
6. **README** rewritten (it said logins and messages were "planned"); `docs/specs.md` local setup
   now lists the Google and Groq keys and what happens without each.

## Built 10 Dec 2026 (committed in `697e910`)

### Namo, the room buddy

A pixel-art little house in the bottom-right corner of the home page. It started as a room finder
(words in, filters out) and grew, at Ralph's asking, into a cheerful chat buddy modelled on the first
DormNamo's Namo (`shared/js/namo/` on `origin/main`), which remembers preferences and shapes Discover.
Mascot canvas: https://claude.ai/artifact/JSuo53jg3fHnzejogjrQf3 (Ralph picked "Little house").

**Launcher.** An "Ask Namo" label with Namo standing beside it on a small shadow, no box (Ralph's
call). Every 15 to 25 s Namo walks a few steps out and back (`hooks/useNamoWalk.js`); still under
reduced motion, the pointer or focus. Hidden, not unmounted, on other pages, so a chat survives a
visit to a room; closing the panel clears the chat (not the memory).

**Panel** (restyled at Ralph's asking: "minimal, Apple style, mostly DormNamo"). A frosted sheet
like Apple's Messages: compact header (32 px Namo, "Your room-hunting buddy · real rooms only", a
round close), pale blue bubbles for Namo and DormNamo blue for the student, quiet outlined pills for
every button, borderless filter chips, rooms as one grouped list with hairlines (up to 4, "Show all
N"), and one pill composer with the gold Send inside (gold stays the one main action). A bottom
sheet on phones. Namo "thinks" 0.6 to 1.4 s before answering (it felt canned when instant). Its face
follows the answer (idle, think, found, none). A grey "groq" after a reply marks that Groq read part
of the message (`source` `model` or `both`); Ralph asked for it. It is text, not Groq's logo: no
official SVG was at hand, and a hand-drawn copy would be wrong. Drop the SVG in `web/public/img/` to swap.

**How a message is handled** (`send` in `hooks/useAsk.js`, in this order; 1 to 4 never reach the server):
1. **Memory** (`memoryIntent`, `lib/ask.js`): "what do you remember" (preferences plus the neuron's
   sentence), "forget my preferences" (keeps the school, has Undo), and "yes"/"sige"/"no" right after
   an offer.
2. **Guard** (`guard`, `lib/ask.js`, Ralph asked): a crisis (English, Tagalog, Cebuano) gets the NCMH
   hotline 1553 and 911, a safety worry 911 and Report, a message that is only insults a calm line.
   Swearing inside a real search still searches.
3. **About me** (`aboutMe`, `lib/talk.js`, 1.0's PHRASES/WHY): whole phrases only. "Online classes"
   adds Wi-Fi, "so hot" Aircon, "I'm a girl" female, "money's no issue" drops the budget: each changes
   Discover's preferences at once, says it back ("Got it, you need a solid connection...") and offers
   Undo. "I'm broke" and "don't want to walk far" ask one follow-up with buttons (budget incl. "No
   limit for now"; distance). Quiet, kitchen, curfew and visitors are only acknowledged.
4. **Small talk** (`understand`, `lib/talk.js`): 1.0's classifier ported (CANON synonyms, typo repair
   incl. squeezed letters, TF-IDF over words, word pairs and trigrams, inverted index), about 45
   intents with rotating replies and the first name. With a room word in the message (`SEARCHY`) it
   needs a near-exact match, so searches still search. A leading "I said", "okay", "so" is dropped
   before matching; a tie goes to the example covering more of the message. "Show me rooms", "what's
   the best for me", "I want a good place" search the saved preferences here. If the student repeats
   themselves or shouts after small talk (`frustrated`), Namo says "Sorry, my bad!" and shows rooms.
5. **Search** (`POST /api/ask`): word lists first (`server/askRules.js`: schools, budget, gender,
   types, amenities, distance, cheapest/nearest, and `needs`). Only leftover words go to Groq
   (`openai/gpt-oss-20b`, strict schema, 4 s timeout), which returns the same filters plus `needs`,
   `intent` and a short `reply`, all parsed by `ModelAnswer`. The browser picks rooms from its own
   listings (`lib/ask.js`, same rules as the grid). A follow-up ("with wifi too", "cheaper") merges
   onto the previous search.

**Implications** (Ralph: "let Namo imply and understand implications"). The prompt lets Groq fill
what a question clearly implies ("zoom classes" Wi-Fi, "hate the heat" Aircon, "for my sister"
female; tested live) but never a rent or an unasked sort. `needs` carries wants no listing records
(space, private, quiet, clean, safe, kitchen, curfew, visitors, parking, laundry, pets, food,
transport): Namo answers each with a fixed honest line (`NEED_TEXT`), and "spacious"/"private" offer
a "Show apartments" button. "Give me the spacious" now gets an answer instead of "not sure".

**Groq may talk** (Ralph reversed "model text is never shown", 10 Dec: "allow groq to imply and
create statements in the context of dorm listing only"). `server/askReply.js` drops any reply with a
digit, peso sign, unit, room name (live listings, cached 10 min), amenity claim ("has Wi-Fi"),
urgency ("slots left"), link, medical/legal/money advice word or emoji, or more than three sentences.
The page shows a passing reply only when it has no filters, needs or template of its own. `intent`
`best_for_me` shows the student's best fits. Live: "im kinda lost" got a helpful nudge, "who won the
nba finals" was steered back to rooms. `CLAUDE.md` and the privacy page say the same.

**Memory, all in this browser.** Namo's memory is Discover's own preferences (`dn2:discover-prefs`):
one store, read by Discover's match %, the neuron's prior and Namo's order. They change only when the
student taps "Remember for Discover" after a search (offered when the search found rooms and would
change something; only the fields it named), answers a follow-up, or tells Namo about themselves;
always said back, with Undo. `dn2:namo` holds only when Namo last saw them, for "Welcome back,
Ralph! Still looking near MSU-IIT, up to ₱3,000...?" with a "Show my best fits" button. Discover's
preferences dialog shows a saved budget or distance that is not one of its fixed choices. Not done,
by choice: saved preferences never filter Namo's own searches (a saved budget would hide every "Rate
on request" place); they rank them.

**Ranking.** Namo's answers are ordered by the taste neuron with the same `blend` and gate as "For
you" (`rankForYou`): nothing hidden, "Not for me" rooms last, an explicit cheapest/nearest wins,
"Best fits for you first" plus the top room's learned reason. Trained once per answer.

**Limits** (in memory, reset at midnight Manila or on restart): guests 5 questions a day by IP,
accounts 30, the site 800 model calls a day and 25 a minute. Steps 1 to 4 and "show my best fits"
cost nothing.

**Decisions (Ralph), in order.** Groq, not Gemini (Gemini's free tier trains on prompts, has human
review, and forbids apps likely used by under-18s; some first-years are 17). Chat not stored. Model
text never shown, then reversed on 10 Dec within the check above. Remembering is the student's
choice, always said back. Not ported from 1.0: the weak "interest" signal from asking about a room
(the neuron learns from explicit choices only; changing that is Ralph's call), Gemini rewording,
naming rooms in chat ("does Uy Pad have wifi?") and "why is this best for me" explanations.

**Found while testing.** None of the 13 listings publishes rent, so every budget finds nothing; the
example questions avoid budgets and the budget follow-up warns about it.

**How to teach Namo** (Ralph asked): add example sentences and replies to `INTENTS` and synonyms to
`CANON` in `lib/talk.js`; phrases about the student to `SAYS` there; words to the lists in
`server/askRules.js` (a common word that wastes a Groq call goes in `FILLER`); rules for Groq in
`INSTRUCTIONS` in `server/ask.js`. Namo stores no questions, so misses come from watching people
use it. A routing check (55 messages) is in the scratchpad below; moving it into the repo as
`npm run namo-check` was offered.

### The taste neuron

Ralph asked for "a neural network for user preference picking", then said "go" on the plan.
`lib/taste.js`: one neuron (logistic regression, gradient descent, 300 epochs, about 1 ms) learning
one student's tastes from hearts (y = 1) and "Not for me" (y = 0), over 12 inputs per room. Weights
start from the Discover preferences and are pulled back to them (λ = 0.15). It has no say under 3
choices and at most half the ranking (at 20 choices); `match.js` keeps the rest.

- **Where:** Discover's order (learned reason first on the card, red heart), a "For you" sort in Rooms
  (a sentence above the grid, the reason on each card, hidden rooms last), "What we've learned" in
  Discover's preferences, and now Namo's answers and "what do you remember". "Forget what I like"
  (`dn2:taste-forgot`) leaves past choices out and keeps the hearts.
- **Storage:** none for the output. Weights, scores and reasons live in page memory and are retrained
  when a list opens; only the inputs are stored (hearts in `saves` for students or `dn2:saved-ids`,
  hides in `dn2:discover-passed`, preferences in `dn2:discover-prefs`). Storing weights (to follow a
  student across devices) would need a table and a privacy change.
- **Decisions (Ralph):** one neuron, not a deeper net (would memorise a handful of choices and could
  not say why); explicit choices only, no clicks or viewing time; nothing learned across students.
  Rankings are taken when a list opens, not on each tap, so nothing jumps under the pointer.
- **Limit:** with 13 listings it has little to reorder, and it cannot be measured against `match.js`
  until real students use it.
- **Diagram:** `docs/taste-neuron.svg` (same style as `neural-network.svg`), generated by
  `gen-taste.mjs` in the second session's scratchpad (see Tests); change its numbers if `taste.js` changes.

Privacy page, `docs/api.md` ("Ask Namo": `needs`, `intent`, `say`) and `CLAUDE.md` are up to date for both.

## Waiting on Ralph

1. **Commit** the uncommitted work when happy.
2. **Groq:** Zero Data Retention is on (Ralph, 11 Dec), and the privacy page says Groq does not
   store or log questions. If the Groq account or key ever changes, turn it on there too, or that
   line stops being true. Still read Groq's Services Agreement before launch (whether Groq trains
   on API data is not in its public pages, so the privacy page makes no claim about it).
3. **Crisis line:** the numbers are checked (item 5 above); still read the Tagalog and Cebuano word
   lists (`CRISIS`, `SAFETY`, `FOUL`) and the about-me phrases (`SAYS`, `lib/talk.js`).
   **Legal pages:** confirm the three defaults in the terms ("Built 11 Dec", item 3), and have
   someone who knows the Data Privacy Act read both pages before launch.
4. **Before deploy behind a proxy:** guests are counted by `getConnInfo` address, which would be the
   proxy's; read the forwarded address instead, or every guest shares one count of 5.
5. Older items, still open: try the welcome step with a real new account; publish the Google app out
   of Testing; a project privacy contact.
6. Offered, not decided: `npm run namo-check` in the repo; a "That wasn't right" button (stores missed
   questions, so a privacy change); a higher guest limit in development only; Groq's real logo;
   naming rooms in chat and "why is this best for me"; show only Namo (no label) on phones if the
   corner feels crowded; move `gen-taste.mjs` into the repo.

## Built 10 Dec 2026 (committed in `ae8b3e0`)

**Google-only sign-in** (`auth.js`). Email and password are off (`emailAndPassword.enabled: false`).
Any Google account works if Google says its email is verified; otherwise `EMAIL_NOT_VERIFIED`. Ralph
first asked for Gmail only, then chose every Google account. Google's tokens are stored encrypted
(`encryptOAuthTokens`). `prompt: "select_account"`, so a shared laptop never signs in as the last
person. A password account with the same email is joined to Google only when its `emailVerified` is
true (Better Auth's default); Ralph's admin was set true by hand and is now joined.

**Failed sign-ins** come back as `/?error=<code>`. `lib/authReturn.js` reads it once, at module level
(not in a `useState` initialiser, which StrictMode runs twice), cleans the address bar, and shows fixed
text per code. It never shows the URL's `error_description`: anyone can write a link, and it would put
their text ("pay 500 to unsuspend") in our dialog. Tested with such a link.

**The welcome step** (`components/Setup`, `server/account.js`, `016_user_setup.sql`). A new account
is a `student` with `onboarded_at` empty; `App.jsx` shows only Setup until `POST /api/me/setup`
sets the role (once, then locked; an admin stays admin) and the display name. The sign-in dialog is
one Google button for new and returning people. A landowner button pre-picks "List my place" through
`sessionStorage` `dn2:role-hint` (`lib/roleHint.js`). Accounts that existed before 016 were marked
set up, including the two test students (so they never saw the step, and have no Google photo: they
were made in the hour photos were discarded). To try the step with them:
`update "user" set onboarded_at = null where email in (...)`.

**Profile pictures** (`PhotoPicker`, `ProfileDialog`, `Avatar`). Google's photo (kept in `image`),
one uploaded to `dormnamo/avatars/<userId>` (public, 512 px on arrival, shown as a 256 px face crop),
or none (initials). Saves the moment it is picked; replacing or removing an uploaded one deletes the
file. Edit profile in the header menu changes name and picture; the role is shown, never offered.
Faces show in the header, in direct chats (`other.image`), and as "Listed by" on a landowner's room
page (`owner` on each listing, public). Never on reviews (first names only). Google photos load with
`referrerPolicy="no-referrer"` and the privacy page says Google sees the viewer's IP.

**Also in that commit:** nearby places as icon pins (one SVG path per kind in `lib/nearby.js`) and a
"Full map" dialog; chat photos expire 6 months after a chat's last message (`sweep-photos -- --delete`,
"Photo expired"); `sweep-photos` also cleans `dormnamo/avatars/`; `useSaved` now always removes the
old `dn2:saved` key; `docs/neural-network.svg` (a general explainer of how a network learns, in the
style of `schema.svg`) and `docs/considerations.md` (Ralph's notes on what data the site may use).

**Tested:** lint, build; the dialog, welcome step and Edit profile at 360 to 1440 px with `/api/me`
faked through the browser's debugging protocol; email routes refused; the new routes refuse guests and
`role: "admin"`; a real Google sign-in (admin joined, two new accounts made). **Not tested:** a real
upload to `dormnamo/avatars`, and the welcome step with a real new account.

## Decisions Ralph made

- **Sign-in is Google only, any Google account** (10 Dec). Gmail-only was tried and dropped. School
  domains are welcome; a verified-student badge from a school domain is an idea, not built.
- **Data about people only from what they do on DormNamo, with their knowledge; data about places
  from anywhere public** (10 Dec). No third-party cookies, no external search history (not possible
  anyway, even with consent), no data brokers. Email checks (MX, SMTP, validation APIs) are not needed
  while sign-in is Google only.
- **AI:** Groq; facts always from the listings; the model's own short reply only through
  `server/askReply.js` (since 10 Dec); chat not stored; memory is Discover's preferences in the
  browser, changed only with the student's knowledge; the taste neuron runs in the browser only.
  Details in "Built this session".
- Leaflet 1.9.4 with OpenStreetMap tiles; no React wrapper. Google Maps can come later if there is
  revenue: it would mean rewriting `PinMap`, calling Google Places live instead of keeping `places`,
  and dropping the saved `routes` (Google's terms forbid keeping its data). Paid OSM-based services
  (MapTiler, Stadia, Geoapify) are the cheaper middle step.
- Routed walking distance is allowed on the route card only.
- "Open now" was left out: only about 1 in 10 places have hours on OpenStreetMap.
- Admin suspension first; user-to-user blocking later (both built).

## Older open items, in detail (item 5 above)

- **Try the welcome step for real:** reset one test student (SQL above) or use a Google account that
  never used DormNamo; pick a role, change the name, upload a photo, Continue.
- **Google Cloud:** the app is in Testing, so only listed Test users can sign in. Publish it before
  real students use the site (free for the basic scopes). For a real domain, add its origin and
  `/api/auth/callback/google` to the OAuth client.
- **Privacy contact.** Set to Ralph's Gmail for now; swap it for a DormNamo project address before
  the site is public.

## Feature checklist

Ralph's original list of pages, checked against the code.

**Search results (home)**
- [x] Search bar, price, room type and distance filters; Near with six colleges
- [x] Minimal filter panel, listing cards, a List / Map switch (`components/RoomsMap`)
- [x] Namo, bottom right: search, small talk, memory that shapes Discover, Groq connected
- [x] "For you" sort from the taste neuron

**Listing detail**
- [x] Photo gallery, description, price, "I'm interested · Message", report button, "Listed by"
- [x] Room page map, pin picker, nearby places as icon pins, walking routes, "Full map" dialog
- [x] Pin the 13 imported places (Ralph, 11 Dec)
- [x] Tenant reviews (verified tenants only) and the "Saved by students" count
- [ ] The 13 Google Maps places cannot get tenant reviews until a landowner takes one over

**Discover**
- [x] Vertical feed, Save, "Not for me" with Undo, preferences with must-haves and a match %, Saved tab
- [x] Order learned from the student's choices, with reasons and "Forget what I like"

**Accounts, Landowners, Admin**
- [x] Google-only sign-in, welcome step (role once, name, picture), Edit profile
- [x] Add and edit forms, photos, drafts, submit for review, sent-back notes, delete
- [x] Review queue, Reports tab, account suspension with a Suspended tab
- [x] User-to-user blocking in Messages (`015`)

**Messages**
- [x] Chats, offers, tenant groups, cancelling a deal; photos (private, signed); emoji picker
- [x] Chat photos stored at 1280 px, expire 6 months after a chat's last message
- [x] The other person's picture in direct chats

**Gaps and routine**
- [ ] `npm run fetch-places` monthly and `npm run sweep-photos` now and then, both in `server/`;
  nothing runs them on a schedule
- [ ] Before deploy: `NODE_ENV=production`, HTTPS, 2-step verification on the admin's Google account,
  the real domain in the Google OAuth client and the app published out of Testing
- [ ] Also before deploy (found 9 Dec, not built): `trustedOrigins` in `auth.js` lists only localhost
  (read it from `.env`); no `start` script; `secureHeaders` from Hono; rate limits behind the host's
  proxy need the real client IP; one `npm run monthly` for `fetch-places`, `sweep-photos` and photo
  expiry. Host not chosen (Railway suggested)
- [x] `README.md` brought up to date (11 Dec)

## Built earlier (committed)

Route by route in `docs/api.md`, table by table in `docs/schema.md`.

**Discover** (`0fc48e6`, 9 Dec). How it works is in `CLAUDE.md`; the why:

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


## Tests

No test runner. Checks are scripts in temporary scratchpads, which a cleanup will wipe; moving them
into the repo is Ralph's call.

- Playwright (the npm package) is installed in
  `C:\Users\ralph\AppData\Local\Temp\claude\7463dc119886ab48\e10a5e15-bbab-4559-9f32-e36f441952af\scratchpad\`
  (scripts require it by that full path). Its Chromium is in `%LOCALAPPDATA%\ms-playwright\chromium-1255`.
- 10 Dec scripts, no Playwright package needed (Chromium driven over its debugging protocol with
  Node's built-in `WebSocket`): `shot.mjs` (sign-in dialog, error returns, four widths) and
  `shot2.mjs` (fakes `/api/me` with `Fetch.requestPaused` to show the welcome step and Edit profile
  without a real Google account) in
  `C:\Users\ralph\AppData\Local\Temp\claude\7463dc119886ab48\70e4bb57-54b9-4239-8057-f19a4427bee8\scratchpad\`,
  with `gen-nn.mjs`, which generates `docs/neural-network.svg`.
- This session (C:\Users\ralph\AppData\Local\Temp\claude\7463dc119886ab48\e7dea1c8-9d62-4832-8eef-a1fb2d811bb8\scratchpad): Playwright 1.65.2 in `pw\` (`npm i` there, browsers skipped; uses the
  Chromium above). `pw\namo.js` (Namo at four widths, examples, chips, Escape and focus; `walk` as an
  argument also watches the pacing), `pw\talk.js` (a conversation: small talk, search, follow-ups),
  `pw\look.js` (launcher close-ups), `pw\taste.js` (seeds hearts and hides in localStorage, checks
  "For you", Discover's reason, the summary and Forget), `pw\shot-svg.js` (renders an SVG to PNG),
  `taste-test.mjs` (trains the neuron in Node on the 13 listings), `gen-taste.mjs` (the diagram),
  `gen.mjs` and `walk.mjs` (the mascot canvas). All passed at the end.
- Third session (`C:\Users\ralph\AppData\Local\Temp\claude\7463dc119886ab48\0ce79e66-3e87-48ed-af2e-91d831b2a789\scratchpad`):
  `playwright-core` in `pw\` driving the Chromium above through `executablePath`. Panel scripts
  `pw\namo.mjs` (remember, show, forget, typed yes, Discover reads the prefs), `namo2.mjs` (ranking,
  offer rules), `namo3.mjs` (welcome back, about-me, follow-ups, links), `needs.mjs`, `say.mjs`
  (Groq replies, best_for_me), `good.mjs` (repeats and shouting), `groq.mjs`, `look.mjs` (three
  widths). They fake `/api/ask` with `page.route`, so they cost no guest questions. Logic in Node:
  `talk.test.mjs` (55 messages and where each lands; its "thanks" case expects the wrong thing),
  `mem.test.mjs`, `guard.test.mjs`, `reply.test.mjs` (run from `server/` with `--env-file=.env`).
  All passed at the end. The 1.0 bot's source is copied in `v1\` there.
- **The guest limit bites tests:** 5 questions a day per IP. Any change to a server file restarts the
  dev server (`--watch`), which resets the counts; `touch server/ask.js` does it on purpose.
- Earlier scripts (maps, nearby, suspension, Discover) are listed in git history of this file
  (`git show ae8b3e0:HANDOFF.md`, section "Tests"); last results all passed.

Conventions that matter:

- **Test accounts can no longer be made through the API**: sign-in is Google only. A test needs a
  real Google account in Test users, or rows inserted straight into `user` and `session` from a
  throwaway `server/_test.mjs` (imports `./db.js`, run with `node --env-file=.env`), deleted in a
  `finally` block with everything they made, then the script itself deleted.
- Check at 1440, 1024, 390 and 360 px, and that 360 and 390 have no sideways scroll.

## Traps found this session (Namo and the neuron)

- A chat's example buttons vanish once there is an answer, taking focus with them: focus the input
  after sending, or Escape stops working.
- A list that re-sorts on every heart moves the card from under the pointer: rank when the list opens.
- `sed` edits with backticks or `\b` in the pattern silently did nothing or dropped a backtick here;
  use the Edit tool or Python for those.
- Groq strict mode needs every key in `required` and `null` written into each enum.
- **Python edits on Windows:** a normal (not raw) Python string turns `\b` into a backspace byte, so
  a regex edited that way silently matches nothing. Use a quoted heredoc (`<<'EOF'`) and raw
  strings, and check with `grep -rlP "\x08"`. Every file is CRLF in the working tree (`core.autocrlf`).
- `.test()` on a regex with the `g` flag remembers where it stopped and misses every other call:
  `FOUL` in `guard()` is global, so it is used with `replace`, never `test`.
- The small-talk matcher steals searches unless the message's room words are in `SEARCHY`
  (`lib/talk.js`): "place" was missing, and "I want a good place" got a greeting.

## Traps found in the earlier session

- Better Auth's columns are camelCase: in SQL they need double quotes (`"createdAt"`,
  `"emailVerified"`, `"userId"`, `"providerId"`). Our own columns are snake_case.
- Marking an email verified lets a Google account with that email join the DormNamo account. Do it
  only for an address known to be real and owned: `landownerralph@gmail.com` was not a real Gmail,
  and anyone could have registered it and walked into the account (it was deleted).
- Google's photos (`lh3.googleusercontent.com`) need `referrerPolicy="no-referrer"` on the `<img>`.
- An attempt that "never came back" from Google leaves an unused row in `verification`: that is how
  to tell Google refused it (Test users, redirect URI) rather than our server.
- `sweep-photos` lists Cloudinary by folder prefix: a new photo folder must be added to its `KINDS`,
  or its files are never cleaned.
- Firefox DevTools keeps cookies and localStorage under **Storage**, not Application.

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
