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
| `status` | string | `draft`, `pending` or `published`. This route only ever returns `published` |

- **An empty list** is `[]` with status `200`, not an error.
- **503** `{ "error": "Database is not answering." }`

## GET /api/listings/mine

The signed-in person's own listings, at any status, so an owner can see what is still waiting to be checked.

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

Publishing an already-published listing changes nothing and still answers `200`, so a double click is harmless.

## POST /api/listings

Adds a place. It starts as `pending`, so nobody else sees it until it is checked.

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

Any other key, such as `id`, `rating`, `status` or `ownerId`, is refused with `400`. Text is trimmed.

- **201:** the listing as created, with `"status": "pending"`.
- **400:** `{ "error": "name: Too small: expected string to have >=2 characters", "field": "name" }`
- **401:** `{ "error": "Sign in first." }`
- **403:** `{ "error": "Only landowner accounts can add a place." }` for a student account.

## PATCH /api/listings/:id

Changes a place.

- **Who:** the person who added it, or an `admin`. Nobody else, even another landowner.
- **Input (JSON):** any of the `POST` fields, at least one. The same rules apply.
- **200:** the listing as it now is.
- **400:** nothing to change, or a field failed its rule.
- **401:** not signed in. **403:** not your listing. **404:** no listing with that id.

An owner's edit puts the listing back to `pending`, so a checked listing cannot be quietly swapped for something else after approval. An admin's edit leaves the status alone. The 13 places taken from Google Maps have no owner, so only an admin can edit those.

## Logins

Handled by Better Auth under `/api/auth/*`. Signing in sets an `httpOnly` cookie: the page cannot read it, and the browser sends it with every request by itself. The page never stores passwords or tokens.

Better Auth's own routes reply to errors with `{ "code": "...", "message": "..." }` instead of `{ "error": "..." }`. Show `message` to the person.

### POST /api/auth/sign-up/email

Creates an account and signs it in.

- **Who:** anyone.
- **Input (JSON):**

| Key | Type | Rule |
| --- | --- | --- |
| `name` | string | Required |
| `email` | string | Required, a valid email, not already used |
| `password` | string | Required, 8 to 128 characters |
| `role` | string | `"student"` or `"owner"`; `"student"` if left out. `"admin"` is refused |

- **200:** `{ "token": "...", "user": { "id", "name", "email", "role", ... } }` and the login cookie.
- **Errors** (tested):

| Status | `message` | When |
| --- | --- | --- |
| `422` | User already exists. Use another email. | Email already used |
| `400` | Password too short | Under 8 characters |
| `400` | Role must be student or owner. | Any other role, including `"admin"` |
| `403` | Invalid origin | The request came from a page not in `trustedOrigins` |

A signed-in user can change their name with `POST /api/auth/update-user`, but not their role: that returns `400` "Role cannot be changed."

### POST /api/auth/sign-in/email

- **Who:** anyone.
- **Input (JSON):** `email`, `password`.
- **200:** the user and the login cookie.
- **401:** wrong email or password. The message never says which one was wrong.

### POST /api/auth/sign-out

- **Who:** signed-in user.
- **200:** `{ "success": true }`; the cookie is cleared.

### GET /api/me

Who is signed in. The page calls this when it loads.

- **Who:** anyone.
- **200:** `{ "user": { "id": "...", "name": "Ana", "email": "ana@example.com", "role": "student" } }`
- **200, signed out:** `{ "user": null }`. Being signed out is not an error.
- **503:** `{ "error": "Database is not answering." }`

## Planned

Written here in full when each is built.

| Endpoint | Who | Does |
| --- | --- | --- |
| `GET /api/listings/:id` | Anyone | One listing, or `404` |
| `DELETE /api/listings/:id` | That listing's owner | Remove a listing |
| `POST /api/listings/:id/reject` | Admin | Turn a listing down, with a reason its owner can read |
| `GET`, `PUT`, `DELETE /api/saved` | Signed-in student | Saved rooms (hearts) |

Adding a key to a response never breaks the page; renaming or removing one does, so that needs a change here first.
