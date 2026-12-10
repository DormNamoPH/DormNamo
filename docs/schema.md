# Database schema

The shape of the DormNamo database: its tables, their columns and the rules the database itself enforces. The SQL that creates it lives in `server/sql/`, one numbered file per change. This file explains it; the SQL is the truth.

- **Database:** PostgreSQL 19, database `dormnamo`, owned by the user `dormnamo`.
- **Names:** tables and columns are `snake_case`. The API turns them into `camelCase` (see [api.md](api.md)).
- **Picture:** [schema.svg](schema.svg) shows every table, its columns and where each foreign key points.

16 tables after migrations `001` to `015` (checked against the live database on 9 December 2026):

| Area | Tables | Migrations |
| --- | --- | --- |
| Accounts | `user`, `session`, `account`, `verification` | `004` (Better Auth), `013` (suspensions), `016` (setup) |
| Listings | `listings`, `listing_photos`, `saves` | `001`, `002`, `005` to `007`, `011`; `006` photos; `014` saves |
| Map | `places`, `routes` | `012` |
| Messages | `threads`, `thread_members`, `messages`, `dm_keys`, `blocks` | `008`, `010`, `015` |
| Reports and reviews | `reports`, `reviews` | `009`, `014` |

## `listings`

One row per place a student can rent. Created by `server/sql/001_listings.sql`; `002_listing_details.sql` added the detail columns, `005_listing_owner.sql` the owner and status, `007_review_note.sql` the review note and `011_listing_location.sql` the pin.

| Column | Type | Rule | Meaning |
| --- | --- | --- | --- |
| `id` | `serial` | Primary key | Set by the database, never changes |
| `name` | `text` | `NOT NULL` | The place's name |
| `area` | `text` | | Barangay or street, e.g. "Tibanga" |
| `type` | `text` | `NOT NULL`, one of `Dormitory`, `Boarding house`, `Apartment` | |
| `distance_km` | `numeric(4,2)` | | Straight-line from its own `school`, up to 99.99 km. Used only while there is no pin |
| `rent` | `integer` | Greater than 0 | Pesos per month. `NULL` = not published |
| `rating` | `numeric(2,1)` | | Google Maps rating, e.g. 4.3 |
| `created_at` | `timestamptz` | `NOT NULL`, defaults to now | When the row was added |
| `rating_count` | `integer` | 0 or more | Number of Google reviews |
| `contact` | `text` | | Phone number as written by the source |
| `amenities` | `text[]` | `NOT NULL`, defaults to empty | A list, e.g. `{"CR inside","Aircon"}` |
| `school` | `text` | `NOT NULL`, defaults to `MSU-IIT` | The campus it is near |
| `description` | `text` | | The listing's own words |
| `maps_url` | `text` | | Link to the place on Google Maps |
| `owner_id` | `text` | Points at `user."id"` | Who may edit it. `NULL` on the 13 places taken from Google Maps |
| `status` | `text` | `NOT NULL`, defaults to `pending`, one of `draft`, `pending`, `published` | Only `published` ones whose owner is not suspended appear on the site (`LIVE` in `listings.js`) |
| `review_note` | `text` | 1 to 300 characters | Why an admin sent it back or took it down. Added by `007_review_note.sql` |
| `lat`, `lng` | `double precision` | Valid degrees; both set or both `NULL` | The pin on the map. Added by `011_listing_location.sql` |

**Why `status` exists:** anyone with a landowner account can add a place, so a new listing starts as `pending` and is checked before students see it. Editing a published listing sends it back to `pending`.

**Deleting a person deletes their listings** (`ON DELETE CASCADE`). The Google Maps places have no owner, so they are never touched.

**Why `amenities` is a list, not a string:** the filter asks "does this place have Aircon?". With a list, the answer is a clean `'Aircon' = ANY(amenities)`. With one long string, "Aircon" would also match "No aircon".

**Why the rules sit in the database:** the server checks input too, but the database is the last guard. A bug in the server still cannot save a negative rent or an unknown type.

## places and routes

Added by `012_nearby_places.sql`, for nearby places on a room page.

`places` is a copy of OpenStreetMap shops and services around Iligan, refreshed by `npm run fetch-places` in `server/` (monthly). Each run updates what is still on the map, adds what is new and deletes what is gone.

| Column | Type | Rules | Meaning |
| --- | --- | --- | --- |
| `osm_id` | `text` | Primary key | Its OpenStreetMap address, e.g. `node/4567` |
| `name` | `text` | | `NULL` when unnamed |
| `kind` | `text` | `NOT NULL` | e.g. `Pharmacy`, `ATM` |
| `category` | `text` | `NOT NULL`, one of `convenience`, `market`, `food`, `shopping`, `health`, `money` | Which chip it belongs to |
| `lat`, `lng` | `double precision` | `NOT NULL` | Where it is |
| `fetched_at` | `timestamptz` | `NOT NULL` | When the last run saw it |

`routes` keeps each walk from a listing to a place once FOSSGIS's router has worked it out, so the router is asked about each pair once. Deleting the listing or the place deletes its routes.

| Column | Type | Rules | Meaning |
| --- | --- | --- | --- |
| `listing_id`, `place_id` | `integer`, `text` | Primary key together | From where, to where |
| `from_lat`, `from_lng` | `double precision` | `NOT NULL` | The listing's pin when it was worked out. A moved pin gets a new route |
| `meters`, `seconds` | `integer` | 0 or more | Length along the streets, and the router's walking time |
| `line` | `jsonb` | `NOT NULL` | `[[lat, lng], ...]` along the way |
| `created_at` | `timestamptz` | `NOT NULL`, defaults to now | When the router answered |

**Why a copy of the places:** Overpass, the free service that searches OpenStreetMap, asks public sites not to query it on every page view. One query a month is well within its rules, and room pages never wait on it.

**Why the pin is two columns, not `distance_km` alone:** a distance is from one school only. With a pin, the page measures the straight line to any school whose campus is pinned (`SCHOOL_PINS` in `web/src/data/houses.js`). `distance_km` stays for places with no pin yet.

**Why rent can be `NULL`:** most owners don't publish a price. `NULL` says "unknown". `0` would say "free", which is a lie.

## Login tables (Better Auth)

Created by `server/sql/004_auth.sql`, which the Better Auth CLI generated. Better Auth reads and writes these itself; our code reads `user` and writes only its own columns (below), plus `name`, `role` (once, at setup) and `image` through `account.js`. Their columns are `camelCase` in quotes (`"userId"`), Better Auth's own convention.

| Table | One row per | Key columns |
| --- | --- | --- |
| `user` | Person with an account | `id`, `name`, `email` (unique), `role` (`student`, `owner` or `admin`), Better Auth's `emailVerified`, `image`, `createdAt`, `updatedAt`, and our `suspended_at`, `suspended_reason`, `suspended_by`, `onboarded_at`, `photo_public_id` (see below) |
| `session` | Signed-in browser | `token` (in the login cookie), `expiresAt`, `userId` |
| `account` | Way of signing in | `userId`, `providerId`, `password` (a hash, never the password itself) |
| `verification` | Short-lived code | For email checks and password resets later |

Deleting a user deletes their sessions and accounts too (`ON DELETE CASCADE`).

**Suspensions** (`013_suspensions.sql`) add three snake_case columns to `user`, written only by our own code (`reports.js`), never by Better Auth: `suspended_at` (`NULL` = not suspended), `suspended_reason` (3 to 300 characters, set exactly when `suspended_at` is) and `suspended_by` (the admin). `auth.js` refuses a new session for a suspended account, and suspending deletes the existing ones. A suspended owner's listings keep their `status`; the public queries skip them (`LIVE` in `listings.js`), so lifting the suspension brings them back unchanged.

**Setup** (`016_user_setup.sql`): `onboarded_at` (`NULL` = the welcome step has not run; set once by `POST /api/me/setup`, which is the only time the role can change; every account that existed before 016 was marked set up) and `photo_public_id` (the uploaded profile picture at Cloudinary, `dormnamo/avatars/<userId>/...`, `NULL` when the picture is Google's or there is none). `image` holds the address the page shows: Google's photo, the Cloudinary one, or `NULL`.

## `listing_photos`

Owner photos, up to 5 per listing (`006_listing_photos.sql`). The files live on Cloudinary; a row holds Cloudinary's `public_id` (unique), `width`, `height`, an optional `credit` line, `position` (the order, cover first) and `uploaded_at`. Deleting a listing deletes its rows; `npm run sweep-photos` removes the files left on Cloudinary.

## Messages (`008_messages.sql`)

| Table | One row per | Key columns |
| --- | --- | --- |
| `threads` | Chat about one listing | `kind` (`dm` or `group`), `listing_id`, `status` (`inquiry`, `negotiating`, `agreed`, `declined`; `NULL` for a group), `created_at`, `updated_at` (moves to the top of the list) |
| `thread_members` | Person in a chat | `thread_id`, `user_id`, `role` (`student` or `owner`), `last_read_at`, `joined_at` (010: a group member sees messages from then on; `NULL` means from the start). Who may read a chat comes from here |
| `messages` | Message | `thread_id`, `sender_id` (`NULL` for a system line), `kind` (`text`, `interest`, `offer`, `system`, `photo`), `body` (up to 2000), `data` (jsonb: the offer, the photo, what a system line is about), `created_at` |
| `dm_keys` | Student and place pair | `listing_id`, `student_id` (primary key together), `thread_id` (unique). Keeps it to one chat per student per place |

`010_tenant_groups.sql` also allows at most one `group` thread per listing (a partial unique index), so two deals agreed at the same moment end up in the same group.

A `photo` message keeps no file of its own: its `data` is `{ "publicId", "width", "height" }`, naming a private ("authenticated") file at Cloudinary in `dormnamo/chats/<thread id>/`. Deleting a chat or its sender deletes the row; `npm run sweep-photos` then removes the file. Once a chat (`threads.updated_at`) has been quiet for 6 months, `npm run sweep-photos -- --delete` swaps `publicId` for `"expired": true` and deletes the file; the row stays.

Message text is stored as written, not encrypted: anyone with access to the database can read it. The site itself shows a chat only to its members, and to an admin only once a member has reported it.

## Blocks (`015_blocks.sql`)

| Table | One row per | Key columns |
| --- | --- | --- |
| `blocks` | One person blocking another | `blocker_id`, `blocked_id`, `created_at`. Primary key is the pair; nobody blocks themselves. Indexed on `blocked_id` too |

A block closes every direct chat between the two, both ways (`closedFor` in `messages.js`). Deleting either account deletes the row.

## `reports` (`009_reports.sql`, `014`)

One row per report a signed-in person makes about a live listing, a chat they are in, or a tenant review.

| Column | Rule | Meaning |
| --- | --- | --- |
| `reporter_id` | `NOT NULL`, points at `user."id"` | Who reported it. Never shown to the listing's owner |
| `listing_id`, `thread_id`, `review_id` | Exactly one is set (`reports_one_target`, from `014`) | What was reported |
| `reason` | One of `scam`, `wrong_info`, `unavailable`, `harassment`, `other` | The server decides which fit which target |
| `note` | 1 to 500 characters | The reporter's own words, optional |
| `status` | `open`, `closed` or `actioned`, defaults to `open` | `actioned`: an admin took the listing or review down, or suspended someone |
| `created_at` | `NOT NULL`, defaults to now | When it was sent. Also counts the 10-a-day limit |
| `resolved_at`, `resolved_by` | `resolved_by` goes empty if that admin is deleted | When and which admin decided |

Three partial unique indexes (`reports_one_open_listing`, `_thread`, `_review`) allow one *open* report per person per thing, so pressing Report twice adds nothing.

## Reviews and saves (`014_reviews_and_saves.sql`)

| Table | One row per | Key columns |
| --- | --- | --- |
| `reviews` | Tenant's review of a place | `listing_id`, `author_id`, `overall` (1 to 5), `water`, `noise`, `landlord`, `walk` (1 to 5 or `NULL`), `body` (1 to 2000), `reply` and `replied_at` (the landowner's answer), `removed_reason` (set by an admin's takedown), `created_at`, `updated_at`. Unique per `(listing_id, author_id)` |
| `saves` | Student's saved place | `user_id`, `listing_id`, `created_at`. Primary key is the pair |

Who may write a review (a student whose deal there was agreed) is the server's rule, not the database's. Deleting a place or an account deletes its reviews and saves. A taken-down review is kept, hidden, so the report about it still points at something.

014 also adds `reports.review_id` (see `reports`).

## Rules for changing it

1. Write a new numbered file in `server/sql/`. Never edit one that has run.
2. Run it as the app user: `psql -U dormnamo -d dormnamo -h localhost -f server/sql/0NN_name.sql`
3. Update this file, [schema.svg](schema.svg) and, if the API changes, [api.md](api.md).
