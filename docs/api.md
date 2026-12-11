# API contract

This is the promise between the page (`web/`) and the server (`server/`). If the code and this file disagree, the code is wrong. Change this file first, then the code.

## General rules

- **Base path:** every endpoint starts with `/api`. In development, Vite on port 5173 forwards `/api` to Hono on port 8787.
- **Format:** responses are JSON, except `/api/health`, which is plain text.
- **Names:** JSON keys are `camelCase` (`distanceKm`). The database uses `snake_case` (`distance_km`); the server converts, so the page never sees database names.
- **Numbers are numbers:** `0.4`, not `"0.40"`.
- **Missing values are `null`,** never `0` or `""`. A `null` rent means the owner has not published one.
- **Errors** return a status code and a body of `{ "error": "message for a person" }`.

| Status | Meaning |
| --- | --- |
| `200` | OK |
| `400` | The request is wrong (bad input) |
| `404` | Not found |
| `500` | The server broke |
| `503` | The database is not answering |

## GET /api/health

Checks that the server is up and the database answers.

- **Who:** anyone.
- **Input:** none.
- **200**, plain text: `ok`
- **503**, plain text: `database down`

Used by `web/public/health.html`.

## GET /api/listings

Published listings, in `id` order. The page sorts them itself (Recommended, closest, price), so the API keeps the same order as the fallback data.

Listings waiting to be checked (`pending`) are not here. Their owner sees them through `GET /api/listings/mine`.

- **Who:** anyone.
- **Input:** none for now. Filtering happens on the page.
- **200**, JSON array:

```json
[
  {
    "id": 1,
    "name": "T&D Dormitory",
    "area": "Purok 17",
    "type": "Dormitory",
    "distanceKm": 0.3,
    "rent": null,
    "rating": 5.0,
    "ratingCount": 1,
    "contact": "+63 955 801 7633",
    "amenities": ["CR inside"],
    "school": "MSU-IIT",
    "description": "Dormitory near MSU-IIT. Contact the owner for rent.",
    "mapsUrl": "https://maps.google.com/?cid=...",
    "location": { "lat": 8.2401, "lng": 124.2443 },
    "status": "published"
  }
]
```

| Key | Type | Notes |
| --- | --- | --- |
| `id` | integer | Never changes |
| `name` | string | |
| `area` | string or `null` | Barangay or street |
| `type` | string | `"Dormitory"`, `"Boarding house"` or `"Apartment"` |
| `distanceKm` | number or `null` | Straight-line from MSU-IIT, in km |
| `rent` | integer or `null` | Pesos per month. `null` = not published. Never guessed |
| `rating` | number or `null` | Google Maps rating, 1.0 to 5.0 |
| `ratingCount` | integer or `null` | Number of Google reviews |
| `contact` | string or `null` | Phone number as written by the source |
| `amenities` | array of strings | Empty `[]` when none are published, never `null` |
| `school` | string | The campus it is near, `"MSU-IIT"` by default |
| `description` | string or `null` | The listing's own words |
| `mapsUrl` | string or `null` | Link to the place on Google Maps, `http` or `https` only |
| `location` | object or `null` | The pin on the map, `{ "lat": number, "lng": number }`. `null` until someone places it. Public, like the address |
| `status` | string | `draft`, `pending` or `published`. This route only ever returns `published` |
| `reviewNote` | string or `null` | Why an admin sent it back. Only ever set on a `draft`; cleared when it is submitted or published |
| `canMessage` | boolean | A landowner on DormNamo answers messages about it. `false` for the places taken from Google Maps. The owner's id is never sent |
| `savedCount` | integer | How many students saved it (`saves`). A count only; who saved it is never sent |
| `tenantRating` | object or `null` | `{ "avg": 4.3, "count": 3 }` from verified tenants' reviews anyone can see. `null` with no reviews. Never mixed with `rating` |
| `owner` | object or `null` | `{ "name", "image" }`: the landowner's display name and picture (`image` may be `null`). `null` for places taken from Google Maps. Never their id or email |

- **An empty list** is `[]` with status `200`, not an error.
- **503** `{ "error": "Database is not answering." }`

## GET /api/listings/mine

The signed-in person's own listings, at any status, so an owner can see what is still waiting to be checked.
An `admin` also gets every place with no landowner (the ones taken from Google Maps, `canMessage: false`), since nobody else can edit them.

- **Who:** anyone signed in.
- **200:** the same shape as above, including `pending` and `draft` rows.
- **401:** `{ "error": "Sign in first." }`

## GET /api/listings/pending

Every listing waiting to be checked, oldest first, so the queue is worked front to back.

- **Who:** an `admin`. Nobody else, not even the owner of those listings (they use `/mine`).
- **200:** the same shape as `GET /api/listings`, all with `"status": "pending"`.
- **401:** `{ "error": "Sign in first." }` **403:** `{ "error": "Admins only." }`

## POST /api/listings/:id/publish

Approves a listing, so students can see it.

- **Who:** an `admin`.
- **Input:** none.
- **200:** the listing, now `"status": "published"`.
- **401:** not signed in. **403:** not an admin. **404:** no listing with that id.

Publishing an already-published listing changes nothing and still answers `200`, so a double click is harmless. Publishing clears `reviewNote`.

## POST /api/listings/:id/reject

Sends a waiting listing back to its owner, with the reason. It becomes a `draft` again, leaves the queue, and carries the reason as `reviewNote` until the owner submits it again.

- **Who:** an `admin`.
- **Input (JSON):** `{ "reason": "The photos are of another building." }`, 3 to 300 characters. The owner reads it, so say what to fix.
- **200:** the listing, now `"status": "draft"` with `reviewNote` set.
- **400:** no reason, or too short. **401:** not signed in. **403:** not an admin. **404:** no listing with that id.
- **409:** the listing is not `pending`. A live listing is not "sent back".

## POST /api/listings/:id/submit

The owner sends a draft to be checked. Clears `reviewNote`: the owner has answered it, and the admin judges the listing as it is now.

- **Who:** the person who added it. Not an admin on someone's behalf.
- **Input:** none.
- **200:** the listing, now `"status": "pending"`.
- **401:** not signed in. **403:** not your listing. **404:** no listing with that id.
- **409:** the listing is not a `draft`: it is already waiting or live.

## POST /api/listings

Adds a place. It starts as `pending`, so nobody else sees it until it is checked, or as a private `draft` when `draft` is `true`.

- **Who:** a signed-in account whose role is `owner` (or `admin`).
- **Input (JSON):**

| Key | Type | Rule |
| --- | --- | --- |
| `name` | string | Required, 2 to 120 characters |
| `type` | string | Required: `Dormitory`, `Boarding house` or `Apartment` |
| `area` | string or `null` | Up to 120 characters |
| `school` | string | Up to 80 characters, `"MSU-IIT"` if left out |
| `distanceKm` | number or `null` | 0 to 99.99 |
| `rent` | integer or `null` | Above 0. Leave it out or send `null` when it is not published: never 0, never a guess |
| `contact` | string or `null` | Up to 40 characters |
| `amenities` | array of strings | Up to 10, `[]` if left out |
| `description` | string or `null` | Up to 2000 characters |
| `mapsUrl` | string or `null` | A `http` or `https` link, up to 500 characters |
| `location` | object or `null` | `{ "lat", "lng" }`, both numbers, inside a box around Iligan City (lat 7.9 to 8.5, lng 123.9 to 124.6). No other keys. `null` takes the pin off |
| `draft` | boolean | `true` saves it as a draft only its owner sees. `false` if left out |

Any other key, such as `id`, `rating`, `status` or `ownerId`, is refused with `400`. Text is trimmed.

- **201:** the listing as created, with `"status": "pending"` (or `"draft"`).
- **400:** `{ "error": "name: Too small: expected string to have >=2 characters", "field": "name" }`
- **401:** `{ "error": "Sign in first." }`
- **403:** `{ "error": "Only landowner accounts can add a place." }` for a student account.

## Nearby places

Shops and services around a pinned listing, and the walk to one of them, for the room page's
map. Both are in `server/places.js`. The places are our own copy of OpenStreetMap, filled by
`npm run fetch-places`; the browser never asks OpenStreetMap or the route service itself.

### GET /api/listings/:id/nearby

Every place within 1 km in a straight line of the listing's pin, nearest first, at most 20 of
each category.

- **Who:** anyone. Only for a `published` listing.
- **200:**

```json
{
  "places": [
    {
      "id": "node/4567",
      "name": "7-Eleven",
      "kind": "Convenience store",
      "category": "convenience",
      "location": { "lat": 8.2412, "lng": 124.2458 },
      "meters": 420
    }
  ],
  "more": ["food"]
}
```

| Key | Type | Notes |
| --- | --- | --- |
| `id` | string | The place's OpenStreetMap address, e.g. `node/4567` or `way/89` |
| `name` | string or `null` | `null` when it has no name on the map; show `kind` instead |
| `kind` | string | What it is, e.g. `"Pharmacy"`, `"ATM"` |
| `category` | string | `convenience`, `market`, `food`, `shopping`, `health` or `money` |
| `meters` | integer | Straight line from the pin |
| `more` | array of strings | Categories with more than 20 places nearby (the page shows "20+") |

- **404:** `{ "error": "Unknown listing." }` (missing or not published) **409:** `{ "error": "This place is not pinned on the map yet." }`

### GET /api/listings/:id/route/:placeId

The walk from the listing's pin to one place, along mapped streets. `placeId` is the place's `id`
as it is, slash included (`/api/listings/12/route/node/4567`). Worked out by FOSSGIS's walking
router the first time and saved; asked again only if the pin has moved. The server asks the
router at most once a second, so a new route can take a moment.

- **Who:** anyone. Only for a `published`, pinned listing and a place within its 1 km.
- **200:** `{ "meters": 530, "seconds": 420, "line": [[8.2405, 124.2441], ...] }`. `line` is `[lat, lng]` pairs along the way.
- **404:** `{ "error": "Not a place near this listing." }`, `{ "error": "No walking route was found." }` or `{ "error": "Unknown listing." }`
- **409:** not pinned. **503:** `{ "error": "The route service is not answering. Try again in a minute." }`

## Photos

Photo files live at Cloudinary, not on our server. The browser sends the file straight to
Cloudinary, so a large upload never passes through us. Our server's job is to say who is
allowed to upload, and to remember which photo belongs to which listing.

The order is: ask us to sign an upload, upload to Cloudinary, then tell us what was uploaded.
A photo Cloudinary has but we were never told about is simply not shown anywhere.

### POST /api/listings/:id/photo-signature

Signs one upload. The signature is made from the exact folder we chose, so it cannot be used
to put a file anywhere else in the account.

- **Who:** the person who added the listing, or an `admin`.
- **Input:** none.
- **200:**

```json
{
  "cloudName": "dormnamo",
  "apiKey": "123456789012345",
  "timestamp": 1796700000,
  "folder": "dormnamo/listings/12",
  "signature": "a1b2c3..."
}
```

- **401:** not signed in. **403:** not your listing. **404:** no listing with that id.
- **409:** `{ "error": "A listing can have 5 photos." }` when it is already full.
- **503:** `{ "error": "Photos are not set up yet." }` when the Cloudinary keys are missing.

The `apiKey` and `cloudName` are public: they appear in the upload request the browser makes.
The API secret never leaves the server.

### POST /api/listings/:id/photos

Records a photo that Cloudinary has accepted.

- **Who:** the person who added the listing, or an `admin`.
- **Input (JSON):**

| Key | Type | Rule |
| --- | --- | --- |
| `publicId` | string | Required. Must start with this listing's own folder |
| `version` | integer | Required. From Cloudinary's answer, used to check the signature |
| `signature` | string | Required. Cloudinary's answer signature, checked against our secret |
| `width` | integer | Required, above 0 |
| `height` | integer | Required, above 0 |
| `credit` | string or `null` | Up to 120 characters. Where the photo came from, if not the owner's |

The signature is checked before anything is saved, so nobody can claim a file they did not
upload, or a file belonging to another listing.

- **201:** `{ "id": 4, "url": "https://res.cloudinary.com/...", "width": 1600, "height": 1200, "credit": null, "position": 0 }`
- **400:** a field failed its rule, or the signature did not match.
- **401:** not signed in. **403:** not your listing. **404:** no listing with that id.
- **409:** the listing already has 5 photos.

### DELETE /api/listings/:id/photos/:photoId

Removes a photo from the listing, and deletes its file at Cloudinary (clearing the CDN's cached copies too).

- **Who:** the person who added the listing, or an `admin`.
- **200:** `{ "ok": true }`. **404:** no such photo on that listing.

The photo leaves the listing even if Cloudinary cannot be reached; the file left behind is removed by `npm run sweep-photos -- --delete` in `server/`, which deletes every file under `dormnamo/listings/` that no listing uses (and is how files of deleted listings and accounts go, since the database removes those rows by itself).

### Photos in a listing

Every route that returns a listing also returns its photos, newest listing order kept:

```json
"photos": [
  { "id": 4, "url": "https://res.cloudinary.com/dormnamo/image/upload/f_auto,q_auto,w_800/dormnamo/listings/12/a1b2c3", "width": 1600, "height": 1200, "credit": null }
]
```

`url` is built by the server, already asking Cloudinary for a sensible width and format.
A listing with no photos has `"photos": []`, never `null`, and the page shows its stock
picture instead.

## DELETE /api/listings/:id

Deletes a listing for good. The page asks "Are you sure" first.

- **Who:** the listing's owner, or an admin. The page offers it only on listings with a landowner, not the places taken from Google Maps.
- **200:** `{ "ok": true }`. Everything tied to the listing goes with it in the database: its photos, its chats with students (offers and the tenant group included), its reports and saved walks. The photo files at Cloudinary are then deleted; one that fails is left for `npm run sweep-photos`.
- **401:** not signed in. **403:** not yours. **404:** no such listing.

## PATCH /api/listings/:id

Changes a place.

- **Who:** the person who added it, or an `admin`. Nobody else, even another landowner.
- **Input (JSON):** any of the `POST` fields except `draft`, at least one. The same rules apply.
- **200:** the listing as it now is.
- **400:** nothing to change, or a field failed its rule.
- **401:** not signed in. **403:** not your listing. **404:** no listing with that id.

An owner's edit puts the listing back to `pending`, so a checked listing cannot be quietly swapped for something else after approval. A `draft` stays a `draft` (send it with `/submit`). An admin's edit leaves the status alone. The 13 places taken from Google Maps have no owner, so only an admin can edit those.

## Messages

Chats between a student and a landowner about one listing, as on the original site. Phase 1 is text, phase 2 offers, phase 3 tenant groups, phase 4 photos; all use the same tables (`server/sql/008_messages.sql`). Every route answers only to someone in the chat; a chat that is not yours answers `404`, the same as one that does not exist, so ids cannot be probed.

Sending is limited to 60 messages an hour per account: past that, `429` with `{ "error": "That is a lot of messages in one hour..." }`.

### POST /api/listings/:id/interest

"I'm interested · Message". Opens the chat with the place's landowner, or reopens it: one chat per student per place.

- **Who:** anyone signed in except the listing's own landowner.
- **Input (JSON):** `{ "note": "..." }`, optional, up to 2000 characters.
- **201:** `{ "threadId": 7, "isNew": true }`. A new chat starts with an `interest` message naming the place (carrying the note, if any).
- **200:** `{ "threadId": 7, "isNew": false }`. The chat already existed; a note, if sent, is added as a text message.
- **401:** not signed in. **404:** no live listing with that id.
- **409:** the place has no landowner on DormNamo (`canMessage` is `false`), or it is your own. Also `{ "error": "You can't message this landowner." }` when either of you blocked the other (see Blocking), unless a chat already exists and no note was sent: then **200** opens the old chat, read-only.

### GET /api/threads

Every chat you are in, newest activity first.

```json
[{
  "id": 7, "kind": "dm", "status": "inquiry", "myRole": "student", "updatedAt": "...", "unread": 2,
  "other": { "name": "Maria", "role": "owner" }, "closed": null,
  "listing": { "id": 12, "name": "Sunrise Boarding House", "rent": 3500, "area": "Tibanga", "type": "Dormitory", "photo": "https://..." },
  "last": { "kind": "text", "body": "Is there a curfew?", "data": {}, "mine": false, "senderName": "Maria", "at": "..." },
  "members": null, "groupId": null
}]
```

`kind` is `dm` or `group`. `status` is the deal: `inquiry`, `negotiating`, `agreed` or `declined`; `null` for a group. `unread` counts messages from others since you last opened the chat. Names only, never emails.

- A `dm` has `other` (the one other person) and `groupId`: the place's tenant group once the deal is agreed and you are in it, else `null`. `members` is `null`.
- A `dm` also has `closed`: `null` while it is open, else why it is read-only for you: `"suspended"` (an admin suspended the other person), `"blocked"` (you blocked them) or `"closed"` (they blocked you; it never says so). A `group` has `closed: null`.
- A `group` has `members`, `[{ "name", "role" }]` with the landowner first, and `other` and `groupId` are `null`.

**Tenant groups.** A place has at most one group: its landowner and every student who agreed a deal there. Accepting an offer adds the student (making the group, with the landowner, if it is the first) and posts "Ana joined the group." The group is never told anyone's rent. A student sees the group's messages from when they joined; the landowner sees all of it. Offers are not made in a group.

- **401:** not signed in.

### GET /api/threads/:id/messages

The messages of one chat, oldest first (up to 500). `?after=<id>` returns only newer ones, which is how an open chat checks for replies. Opening a chat marks it read for you.

```json
[{ "id": 31, "kind": "text", "body": "Hello", "data": {}, "mine": true, "senderName": "Juan", "at": "..." }]
```

`kind` is one of:

- `text`.
- `interest`: the card that opens a chat. `data`: `{ "listingId", "name" }`.
- `offer`: `body` is the note (may be empty). `data`: `{ "rent": 3000, "moveIn": "2027-01-04", "status": "open", "replaces": null }`. `status` is `open`, `accepted`, `declined`, `withdrawn`, `replaced` or `cancelled` (accepted, then the deal was cancelled). `replaces` is the id of the offer it countered, or `null`.
- `system`: a line about the deal, written by the server ("Maria accepted the offer: ..."). `data`: `{ "offerId", "outcome" }`.
- `photo`: `body` is empty. `data`: `{ "url", "full", "width", "height", "expired" }`. `expired` is `true` once the file has been deleted, 6 months after the chat's last message (`npm run sweep-photos -- --delete`); `url` and `full` are then `null`. `url` (640 px wide, for the bubble) and `full` (the stored file, at most 1280 px) are signed Cloudinary addresses; `null` when Cloudinary is not set up. The file's name is never sent.

An offer's `status` is current when the message is fetched, but `?after=` only returns new messages, so an offer already on the page never changes there. Read its status from what came after it instead: a `system` message whose `offerId` names it, or an `offer` that `replaces` it. `web/src/lib/offers.js` does this.

- **401:** not signed in. **404:** no such chat, or not yours.

### POST /api/threads/:id/messages

Sends a text message.

- **Input (JSON):** `{ "body": "..." }`, 1 to 2000 characters after trimming.
- **201:** the message, in the shape above.
- **400:** empty or too long. **401:** not signed in. **404:** no such chat, or not yours. **429:** over the hourly limit.

### Photos in a chat

Sent like a listing's photo (see "Photos"): the browser asks for a signature, uploads straight to Cloudinary, then tells the server what it uploaded. Two differences: the file goes into the chat's own folder, `dormnamo/chats/<threadId>`, and as `type: "authenticated"`, so Cloudinary shows it only through an address signed with our secret. It is stored at most 1280 px on its longer side: the browser shrinks it to that (JPEG, quality 0.75), and the signed `transformation` makes Cloudinary shrink anything bigger before storing it. The server signs addresses only for the chat's members, and for an admin reading a reported chat. A signed address does not expire, so a member can pass it on; the privacy page says so. A photo counts towards the hourly limit, and a chat closed by a suspension takes none.

#### POST /api/threads/:id/photo-signature

- **200:** `{ "cloudName", "apiKey", "timestamp", "folder", "type": "authenticated", "transformation": "c_limit,h_1280,w_1280", "signature" }`. Send all of them with the file, unchanged.
- **401**, **404**, **429** as for messages. **409:** the chat is closed (the other person is suspended, or one of you blocked the other). **503:** Cloudinary is not set up.

#### POST /api/threads/:id/photos

- **Input (JSON):** what Cloudinary answered: `{ "publicId", "version", "signature", "width", "height" }`.
- **201:** the `photo` message, in the shape above.
- **400:** the file is outside this chat's folder, or Cloudinary did not sign that answer. **409:** that photo is already in the chat, or the chat is closed. **401**, **404**, **429**, **503** as above.

### POST /api/threads/:id/offers

Makes an offer on the place, or a counter-offer. Either person in the chat may make one. Any offer still waiting for an answer becomes `replaced`. The deal moves from `inquiry` to `negotiating`.

- **Input (JSON):** `{ "rent": 3000, "moveIn": "2027-01-04", "note": "..." }`. `rent` is whole pesos a month, 500 to 100000. `moveIn` is a real calendar day, from today (in Iligan) to a year ahead. `note` is optional, up to 500 characters.
- **201:** the offer message.
- **400:** a field out of range; `field` says which. **401**, **404**, **429** as for messages.
- **409:** the deal is already agreed or declined, or this is a group chat.

Offers count toward the hourly message limit.

### POST /api/threads/:id/offers/:offerId

Answers an offer.

- **Input (JSON):** `{ "action": "accept" | "decline" | "withdraw" }`. The other person accepts or declines; the person who made it withdraws it.
- **201:** the `system` message it posts, which names the outcome. Accepting moves the deal to `agreed`, after which no more offers can be made.
- **403:** answering your own offer, or withdrawing someone else's. **404:** no such offer in this chat. **409:** the offer is no longer open, or the deal is already agreed.

### POST /api/threads/:id/cancel

Cancels an agreed deal, from its direct chat. Either person may. The accepted offer becomes `cancelled`, the deal goes back to `negotiating` (they can keep talking or make a new offer), and the student leaves the place's tenant group, which is told "Ana left the group."

- **Input:** none.
- **201:** the `system` message it posts in the direct chat, with `data` `{ "offerId", "outcome": "cancelled" }`.
- **401**, **404** as for messages. **409:** the deal is not agreed, or this is a group.

### Blocking

One person blocks another from a direct chat (`server/messages.js`, `015_blocks.sql`). A block closes every direct chat between the two, both ways: sending a message, a photo or an offer, and answering one, answer `409` (`"You blocked this person. Unblock them to write here again."` for the blocker, `"This conversation is closed."` for the other). Cancelling an agreed deal and reporting still work. "I'm interested" opens no new chat between them. Group chats, listings and reviews are not touched. Only the blocker sees that it is a block.

#### POST /api/threads/:id/block and DELETE /api/threads/:id/block

Block, or unblock, the other person of this direct chat. Blocking twice is harmless.

- **Who:** someone in that chat.
- **200:** `{ "ok": true }`. **401**, **404** as for messages. **409:** a group chat.

#### GET /api/blocks

The people you blocked, newest first: `[{ "userId", "name", "role", "at" }]`. **401:** not signed in.

#### DELETE /api/blocks/:userId

Unblock from that list, including someone whose chats are gone.

- **200:** `{ "ok": true }`. **401:** not signed in. **404:** you have not blocked them.

## Reports

A signed-in person flags a live listing, a chat they are in, or a tenant review; an admin decides. One open report per person per listing, chat or review (a second answers `409`), and at most 10 reports a day per account (past that, `429`). Reporting a chat is what lets an admin read it: no other route ever shows an admin a chat.

### POST /api/listings/:id/report

- **Who:** anyone signed in except the listing's own landowner.
- **Input (JSON):** `{ "reason": "scam" | "wrong_info" | "unavailable" | "other", "note": "..." }`. `note` is optional, up to 500 characters.
- **201:** `{ "id": 4 }`.
- **400:** unknown reason or note too long. **401:** not signed in. **404:** no live listing with that id. **409:** already reported by you and still open, or your own listing. **429:** over the daily limit.

### POST /api/threads/:id/report

- **Who:** someone in that chat.
- **Input (JSON):** `{ "reason": "harassment" | "scam" | "other", "note": "..." }`.
- **201**, **400**, **401**, **409**, **429:** as above. **404:** no such chat, or not yours.

### GET /api/reports

Admins only. The open reports, oldest first (up to 200).

```json
[{
  "id": 4, "reason": "unavailable", "note": "Already full", "at": "...",
  "reporter": { "name": "Juan" },
  "listing": { "id": 12, "name": "Sunrise Boarding House", "status": "published", "hasOwner": true },
  "chat": null
}, {
  "id": 5, "reason": "harassment", "note": null, "at": "...",
  "reporter": { "name": "Ana" },
  "listing": null,
  "chat": {
    "id": 7, "listing": { "id": 12, "name": "Sunrise Boarding House" },
    "members": [{ "name": "Ana", "role": "student" }, { "name": "Maria", "role": "owner" }],
    "messages": [{ "id": 31, "kind": "text", "body": "...", "photo": null, "sender": "Maria", "role": "owner", "at": "..." }]
  }
}]
```

Exactly one of `listing` and `chat` is set. `messages` is the chat's last 100, oldest first. A `photo` message carries `photo`: `{ "url", "full", "width", "height", "expired" }`, signed as in the chat; every other kind has `null`. Names only, never emails.

- **401:** not signed in. **403:** not an admin.

### POST /api/reports/:id/resolve

Admins only. Decides a report, and with it every other open report on the same listing, chat or review.

- **Input (JSON):** `{ "action": "close" }`, or `{ "action": "takedown", "note": "..." }` for a listing or review report, or `{ "action": "suspend", "userId": "...", "note": "..." }`.
  - `takedown` puts a listing back to `draft` with `note` (3 to 300 characters) as its `reviewNote`, the same as being sent back. On a review it sets the review's `removed` reason: it disappears for everyone but its author, who sees the note.
  - `suspend` suspends `userId`, who must be the reported listing's owner, the review's author, or a member of the reported chat, and not an admin. `note` (3 to 300 characters) is the reason they read when they try to sign in. Their sessions are deleted, so they are signed out at once. See "Suspended accounts" below for what that does.
- **200:** `{ "resolved": 2 }`, how many reports it closed. `takedown` and `suspend` mark them `actioned`, `close` marks them `closed`.
- **400:** `takedown` or `suspend` without a note, `suspend` without a `userId`, or `userId` not part of the report (`field: "userId"`). **401**, **403** as above. **404:** no such report. **409:** already decided, `takedown` on a chat report, or an admin as `userId`.

A review report has `review`: `{ id, listing: { id, name }, overall, body, reply, at, author: { id, name, suspended, isAdmin } }`, and `listing` and `chat` are `null`.

In `GET /api/reports`, a listing report's `listing.owner` is `{ id, name, suspended, isAdmin }` (or `null` for a place from Google Maps), and each `chat.members` entry is `{ id, name, role, suspended, isAdmin }`: the people `suspend` can name.

### POST /api/reviews/:id/report

- **Who:** anyone signed in except the review's author.
- **Input (JSON):** `{ "reason": "wrong_info" | "harassment" | "other", "note": "..." }`, `note` optional, up to 500 characters.
- **201:** `{ "id": 9 }`. **404:** no review anyone can see with that id. **409:** your own review, or already reported by you. **429:** over the daily limit.

### Suspended accounts

A suspended account cannot sign in: `POST /api/auth/sign-in/email` answers `403` with `message` "This account is suspended: <reason>". Its listings keep their status but leave every public route (`GET /api/listings`, nearby places, "I'm interested"). In a direct chat with it, sending a message, making an offer and answering one answer `409` `{ "error": "This account is suspended, so the conversation is closed." }`; cancelling an agreed deal still works. `GET /api/threads` marks such a chat with `closed: "suspended"`.

#### GET /api/suspensions

Admins only. Every suspended account, newest first: `[{ "id", "name", "role", "at", "reason", "by", "hiddenListings" }]`. `by` is the admin's name; `hiddenListings` counts the published listings that come back when it is lifted.

#### POST /api/suspensions/:userId/lift

Admins only. Lifts it: the person can sign in again and their published listings are back.

- **200:** `{ "lifted": true }` **404:** `{ "error": "That account is not suspended." }`

## Logins

Handled by Better Auth under `/api/auth/*`. Signing in sets an `httpOnly` cookie: the page cannot read it, and the browser sends it with every request by itself. The page never stores passwords or tokens.

Better Auth's own routes reply to errors with `{ "code": "...", "message": "..." }` instead of `{ "error": "..." }`. Show `message` to the person.

### Email and password: off

Accounts are Google only (any Google account whose email Google has verified), so a made-up email cannot make an account. `POST /api/auth/sign-up/email` answers `400` `EMAIL_PASSWORD_SIGN_UP_DISABLED` and `POST /api/auth/sign-in/email` answers `400` `EMAIL_PASSWORD_DISABLED` (tested). Accounts made with a password before this keep their row; they get in through Google once their email is marked verified (see the Google section).

Better Auth's own `POST /api/auth/update-user` refuses a role change (`400` "Role cannot be changed."). The page changes the name through `PATCH /api/me` instead (see "Your account").

### POST /api/auth/sign-in/social (Google)

"Continue with Google", the only way to sign up or sign in. Any Google account works (Gmail, school or work, or one made with another address), as long as Google reports its email as verified. Only on when `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` are in `server/.env`. The Google side (OAuth client, redirect URI `<BETTER_AUTH_URL>/api/auth/callback/google`) is set up in Google Cloud.

- **Who:** anyone.
- **Input (JSON):**

| Key | Type | Rule |
| --- | --- | --- |
| `provider` | string | `"google"` |
| `callbackURL` | string | Where to land after a good sign-in. Must be on a `trustedOrigins` origin |
| `errorCallbackURL` | string | Where to land after a failed one; Better Auth adds `?error=<code>` |
| `disableRedirect` | boolean | `true`: the page goes to Google itself |

- **200:** `{ "url": "https://accounts.google.com/...", "redirect": false }`. The page goes to `url`; Google sends the person to `/api/auth/callback/google`, which sets the login cookie and redirects to `callbackURL`. A new account is made as a `student` with `onboarded_at` empty; the welcome step (`POST /api/me/setup`) then sets its real role and name.
- **Errors** arrive on `errorCallbackURL` as `?error=<code>` (and an `error_description` the page ignores, because anyone can write a link with any text in it). The page shows a fixed message per code (`web/src/lib/authReturn.js`):

| `error` | When |
| --- | --- |
| `EMAIL_NOT_VERIFIED` | A new account whose email Google has not verified |
| `account_not_linked` | The email belongs to an account made with a password before Google-only, whose email is not marked verified. An admin moves it by setting `"emailVerified" = true` on that user after checking it is really theirs; the next Google sign-in then joins it |
| `ACCOUNT_SUSPENDED` | The account is suspended |
| `access_denied` | The person cancelled at Google |
| anything else | Shown as a general failure |

A Google account stores the name, the email (marked verified) and the address of the Google photo in `image`. Google's tokens go in `account`, encrypted (`encryptOAuthTokens`).

### POST /api/auth/sign-out

- **Who:** signed-in user.
- **200:** `{ "success": true }`; the cookie is cleared.

## Your account

Routes in `server/account.js`. All need a signed-in user (`401` "Sign in first." otherwise) except `GET /api/me`. Every success answers with the account as it is now, `{ "user": ... }`, in the shape below.

### GET /api/me

Who is signed in. The page calls this when it loads.

- **Who:** anyone.
- **200:** `{ "user": { "id": "...", "name": "Ana", "email": "ana@example.com", "role": "student", "image": "https://..." | null, "setUp": true } }`. `setUp` false means the welcome step has not run: the page shows only that until it has.
- **200, signed out:** `{ "user": null }`. Being signed out is not an error.
- **503:** `{ "error": "Database is not answering." }`

### POST /api/me/setup

The welcome step after a first Google sign-in. Works once.

- **Input (JSON):** `role` (`"student"` or `"owner"`), `name` (2 to 60 characters, trimmed).
- **200:** the account, `setUp` true. An `admin` keeps that role whatever `role` says.
- **409:** "This account is already set up." The role never changes after this.
- **400:** a field fails its rule, e.g. "name: At least 2 characters."

### PATCH /api/me

- **Input (JSON):** `name` only (same rule). Any other key is refused, so the role cannot change here.
- **200:** the account.

### Profile picture

Uploaded straight from the browser to Cloudinary, like listing photos (`web/src/lib/upload.js` with base `/api/me`). The file goes in `dormnamo/avatars/<userId>`, public, shrunk to 512 px on arrival (a signed incoming transformation). Shown as a 256 px face crop.

- **POST /api/me/photo-signature:** `{ cloudName, apiKey, timestamp, folder, transformation, signature }`. `503` "Photos are not set up yet." without Cloudinary keys.
- **POST /api/me/photos:** Cloudinary's answer (`publicId`, `version`, `signature`, `width`, `height`). Checked like a listing photo: the signature against our secret (`400` "Cloudinary did not sign that picture.") and the folder (`400` "That picture belongs to someone else."). **201:** the account, `image` now the Cloudinary address. A previously uploaded picture is deleted at Cloudinary.
- **DELETE /api/me/photo:** no picture (`image` null, initials show). An uploaded one is deleted at Cloudinary. **200:** the account.

The picture (`image`) is Google's, an uploaded one, or null. Who sees it: the people in a chat (`other.image` and `members[].image` in `GET /api/threads`) and, for a landowner, everyone on their listings (`owner` in `GET /api/listings`). Never on reviews.

## Reviews

Tenant reviews of a place (`server/reviews.js`, `014_reviews_and_saves.sql`). Only a student whose direct chat about the place reached `agreed` may write one, so every review is from someone the landowner agreed a deal with. One per student per place; writing again changes it. Reviews show at once; anyone signed in can report one (see Reports), and an admin can take it down. DormNamo's stars are never mixed with the Google `rating`. A review is hidden while its author is suspended.

### GET /api/listings/:id/reviews

Anyone. The reviews of a live listing, newest first.

```json
{
  "summary": { "count": 3, "overall": 4.3, "topics": { "water": { "avg": 3.5, "count": 2 }, "noise": { "avg": null, "count": 0 }, "landlord": { ... }, "walk": { ... } } },
  "reviews": [{
    "id": 4, "author": "Ana", "overall": 4, "water": 3, "noise": null, "landlord": 5, "walk": 4,
    "body": "...", "at": "...", "editedAt": null, "reply": { "body": "...", "at": "..." }, "mine": false, "removed": null
  }],
  "canReview": false, "canReply": false
}
```

- `author` is the first name only. `editedAt` is set when it was changed more than a minute after posting. `noise` is rated as quiet: 5 is quiet.
- `summary` covers only the reviews everyone can see; a topic's `avg` is `null` when nobody rated it.
- Your own review is included even after a takedown, with `removed` holding the admin's reason; nobody else ever receives it.
- `canReview`: you are a verified tenant here and your review was not taken down. `canReply`: you are the landowner.
- **404:** no live listing with that id.

### POST /api/listings/:id/reviews

Write your review, or change it.

- **Input (JSON):** `{ "overall": 1-5, "water", "noise", "landlord", "walk": 1-5 or null, "body": "10 to 2000 characters" }`.
- **201:** the new review, in the shape above. **200:** your review, changed.
- **400:** a field out of range. **401:** not signed in. **403:** not a verified tenant of this place. **404:** no live listing. **409:** your review was taken down; delete it first.

### DELETE /api/reviews/:id

Your own review only. **200** `{ "ok": true }`, **401**, **404**.

### PUT /api/reviews/:id/reply and DELETE /api/reviews/:id/reply

The landowner's one public reply. `PUT` takes `{ "reply": "1 to 1000 characters" }` and answers `{ "body", "at" }`; posting again replaces it. `DELETE` removes it. **401**, **403** (not the landowner), **404** (no such review anyone can see).

## Saved rooms

A student's hearts, stored so they follow them to another device and count towards `savedCount`. Only students: anyone else gets `403` and the page keeps their hearts in the browser. A guest's hearts stay in the browser too, and move to the account the first time they sign in as a student.

- **GET /api/saved:** `[12, 4]`, the ids of your saved listings, oldest first.
- **PUT /api/saved/:id:** saves a live listing. `{ "saved": true }`; saving twice is fine. **404:** no live listing.
- **DELETE /api/saved/:id:** `{ "saved": false }`.
- **401:** not signed in. **403:** not a student.

## Ask Namo

### POST /api/ask

Turns a student's question into filters. Anyone, signed in or not. It never returns rooms or a
sentence: the page picks the rooms from its own listings and Namo's words are fixed templates
(`web/src/lib/ask.js`), so nothing a model writes reaches the page. Small talk ("hi", "thanks") is
answered in the browser and never calls this route; a follow-up ("with aircon too") is sent like any
question and merged onto the previous search by the page, so the server never sees the conversation.

- **Input (JSON):** `{ "q": "2 to 300 characters" }`. Any other key is refused.
- **200:**

```json
{
  "filters": {
    "school": "MSU-IIT",
    "maxRent": 3000,
    "gender": "female",
    "types": ["Dormitory"],
    "amenities": ["Wi-Fi"],
    "withinKm": null,
    "sort": "rec",
    "needs": ["quiet"]
  },
  "source": "rules",
  "intent": "search",
  "say": null,
  "left": 4
}
```

  `school` is one of the six schools or `null`; `gender` `"female"`, `"male"` or `null`; `types` and
  `amenities` only from the site's lists; `withinKm` straight-line km or `null`; `sort` `"rec"`,
  `"pa"` (cheapest first) or `"ds"` (nearest first). Not said means `null`, `[]` or `"rec"`.
  `needs` lists what the student wants that no listing records yet, from a fixed list (`NEEDS` in
  `server/askRules.js`: space, private, quiet, clean, safe, kitchen, curfew, visitors, parking,
  laundry, pets, food, transport); the page answers each honestly and never filters by it. The model
  may fill a field the question clearly implies ("online classes" is Wi-Fi, "for my sister" is
  female), but never a rent or a sort that was not asked for.
  `intent` is the model's reading of the message: `"search"`, `"best_for_me"` (the page shows the
  student's best fits from their saved preferences), `"smalltalk"` or `"other"`; `"search"` when
  the model was not asked. `say` is the model's own short reply, or `null`: it is sent only after
  `server/askReply.js` has checked it (no digits, prices, distances, room names, claims about what a
  place offers, links or emoji; at most three sentences), and the page shows it only when it has
  nothing of its own to say.
  `source` says who read it: `"rules"` (our own word lists, `server/askRules.js`), `"model"` (Groq
  alone) or `"both"`. The model is asked only about words the rules could not read, and only if
  `GROQ_API_KEY` is set; when it fails, times out (4 s) or answers outside the lists, the rules'
  answer goes back alone. `left` is the questions this caller has left today.
- **400:** `{ "error": "Ask in 2 to 300 characters." }`
- **429:** `{ "error": "limit", "signedIn": false }`: 5 questions a day for a guest (by IP address),
  30 for an account. Counts are kept in memory and reset at midnight Manila time or on a restart.
  Separately, the site makes at most 800 model calls a day and 25 a minute; past those, questions
  still work with the rules alone.

## Planned

Written here in full when each is built.

| Endpoint | Who | Does |
| --- | --- | --- |
| `GET /api/listings/:id` | Anyone | One listing, or `404` |

Adding a key to a response never breaks the page; renaming or removing one does, so that needs a change here first.
