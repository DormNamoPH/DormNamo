# Handoff: Messages, reports, groups and privacy

Written for the next Claude Code session on `revamp`, and for Ralph reading it later. Picks up where
the session of 8 December 2026 stopped. Read `CLAUDE.md` first; this file covers only what that file
does not say.

## State

Branch `revamp`, last feature commit `49528bd`; this file and the doc updates are committed after it.
The working tree is clean. Migrations `001` to `010` have run; Ralph runs each new one with `psql` and
says "done".

Database: 2 real accounts, 14 published listings and 1 draft, no chats, no reports. Cloudinary holds
no files. Lint and build pass.

## What was built this session

All of it is described route by route in `docs/api.md` and table by table in `docs/schema.md`.

**Messages** (`server/messages.js`, `web/src/components/Messages/`). "I'm interested · Message" on a
room opens a direct chat between the student and the landowner. The page has no push: `useInbox.js`
polls the list every 15 s and the open chat every 5 s, asking only for messages after the newest id.

**Offers.** Either side sends an offer of rent and a move-in date; it replaces any open offer. The
other side accepts, declines, or the sender withdraws. Every change posts a system message, and the
page works out each offer's status from those messages (`lib/offers.js`), because polling only
returns new rows. Accepting needs a confirm.

**Tenant groups.** One group chat per listing (a partial unique index). A student joins when their
offer is accepted and sees the group from `joined_at`, not earlier messages. "Cancel deal" on the
agreed banner marks the offer cancelled, reopens the deal and removes the student from the group. The
group is told who joined, never the rent.

**Reports** (`server/reports.js`, `components/Report/`, the Reports tab in `Review`). Anyone signed in
can report a listing or a chat, 10 a day, one open report per target. An admin reads a chat only
through a report on it, then closes the report or takes the listing down (back to draft with a note).
One decision settles every open report on that target.

**Filters.** Near lists MSU-IIT and five Iligan colleges ("Any school" first). Distance is a slider
from 0.3 km to the farthest listing, in 0.1 km steps; its top stop means Any. Places with no distance
are hidden while it is on, never guessed. The panel is minimal: no card on desktop, notes only while a
filter is on.

**Privacy and clean-up.** `#/privacy` (`components/Privacy/`) says what is stored and who sees it.
Deleting a photo deletes the Cloudinary file too (`destroyPhoto` in `photos.js`).
`npm run sweep-photos` in `server/` lists files no listing uses (deleted listings and accounts leave
them), and `-- --delete` removes them.

## Waiting on Ralph

- **Privacy contact.** `CONTACT` in `Privacy.jsx` is empty. The page says an address will be added; it
  must be filled before the site is public.
- **School names.** The five colleges in `SCHOOLS` (`web/src/data/houses.js`) were written from
  memory: Iligan Capitol College, Iligan Medical Center College, Lyceum of Iligan Foundation,
  St. Michael's College, St. Peter's College. Check them.
- **Map and per-school distances.** Distances exist only from each listing's own school. Measuring
  from any school needs coordinates and probably a map; suggest libraries with trade-offs first, add
  nothing until Ralph approves.

## Feature checklist

Ralph's original list of pages, checked against the code and updated after `49528bd`.

**Search results (home)**
- [x] Search bar (Where, Budget, Room type)
- [x] Price filter
- [x] Room type filter
- [x] Distance filter: a slider in 100 m steps, straight-line from the school
- [x] Near: any school, with six Iligan colleges and "Any school" first
- [x] Compact, minimal filter panel
- [x] Listing cards

**Listing detail**
- [x] Photo gallery, description, price
- [x] Contact landlord with "I'm interested · Message"
- [x] Report button
- [x] Map on the room page (Leaflet 1.9.4, OpenStreetMap tiles) and a pin picker in the listing form
- [x] Nearby places on a pinned room page (OpenStreetMap copy) with walking routes (FOSSGIS)
- [ ] Run `npm run fetch-places` in `server/` monthly; nothing runs it on a schedule
- [ ] Pin the 13 imported places (admin: My listings shows them, marked "No pin on the map yet")
- [ ] Map of all listings on the home page (later)

**Sign up and log in**
- [x] Sign-up with a role choice, and log-in

**Landowners**
- [x] Landowners page, add and edit forms, photos
- [x] Drafts, submit for review, and the "sent back" reason

**Admin**
- [x] Review queue with approve and send back
- [x] Reports tab: take down a listing, close a report, read a reported chat
- [ ] Blocking accounts. For now a chat report can only be closed.

**Messages**
- [x] Phase 1: text chats, unread counts, reporting
- [x] Phase 2: offers, counter-offers, accept, decline, withdraw
- [x] Phase 3: tenant groups
- [x] Cancel an agreed deal
- [ ] Phase 4: photos and emoji in chats

**Gaps**
- [x] Cloudinary cleanup (`destroyPhoto`, `npm run sweep-photos`)
- [x] Privacy notice at `#/privacy` (contact address still empty, see above)
- [ ] Distances from every school: the code is done (`lib/distance.js`); `SCHOOL_PINS` in
  `web/src/data/houses.js` needs the six campus locations from Ralph
- [ ] Confirm the school list (see above)
- [ ] Before deploy: `NODE_ENV=production`, HTTPS, a strong admin password

**Suggested order from here:** school pins and the 13 listing pins, chat photos and emoji,
blocking accounts, deploy prep.

## Open work, nothing started

- Photos and emoji in chats (phase 4 of Messages). `messages.kind` already allows `photo`.
- Blocking another account in Messages.
- The 10-a-day report limit is untested.
- Run `npm run sweep-photos` now and then; nothing runs it on a schedule.
- A click in the first moment after load, before the session answers, counts as a guest's. Existing
  behaviour, not a regression.
- Before deploy: `NODE_ENV=production` (without it Better Auth has no brute-force limit), HTTPS, a
  strong admin password.

## Tests

No test runner. Checks are Playwright scripts in an earlier session's scratchpad, with Playwright
installed there:
`C:\Users\ralph\AppData\Local\Temp\claude\7463dc119886ab48\e10a5e15-bbab-4559-9f32-e36f441952af\scratchpad\`

That folder is temporary and a cleanup will wipe it. Moving the checks into the repo is Ralph's call.

Conventions that matter:

- Test accounts use `@example.com` and are deleted in a `finally` block, chats and reports with them.
- Sign in through the API and give the browser the cookie with `ctx.addCookies`.
- Wait for the button named `Menu, signed in as ...` before clicking anything that needs a session.
- Dropdown ids in the filters: `#fNearBtn`, `#fNearList`; in the hero: `#qNearBtn`.
- Check at 1440, 1024, 390 and 360 px, and that 360 and 390 have no sideways scroll.

Last results: reports 31 (API) and 26 (UI), offers 44, filters 20, groups and cancel end to end 51.
All passed.

## Traps found this session

- `.pv` is the photo viewer's class prefix. A new page that reused it sat flush left; the privacy page
  uses `.privacy`.
- A grid column for text next to a time needs `minmax(0, 1fr)`, or a long name pushes the time out.
- CRLF line endings: some files are CRLF. A scripted exact-match edit must normalise them first.
- oxlint prints nothing when there are no findings, and it lints stray build folders inside `web/`.
