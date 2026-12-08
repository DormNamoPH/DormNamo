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

All listings, closest to campus first.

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
    "rating": 5.0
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

- **An empty list** is `[]` with status `200`, not an error.
- **503** `{ "error": "Database is not answering." }`

## Planned

Written here in full when each is built.

| Endpoint | Who | Does |
| --- | --- | --- |
| `GET /api/listings/:id` | Anyone | One listing, or `404` |
| `POST /api/listings` | Signed-in owner | Create a listing (checked with zod) |
| `PATCH /api/listings/:id` | That listing's owner | Change a listing |
| `/api/auth/*` | Anyone | Sign up, sign in, sign out (Better Auth) |
| `GET`, `PUT`, `DELETE /api/saved` | Signed-in student | Saved rooms (hearts) |

When migration `002` adds the card fields (rating count, contact, amenities, school, description, map link), they are added to `GET /api/listings` as new keys. Adding keys never breaks the page; renaming or removing one does, so that needs a change here first.
