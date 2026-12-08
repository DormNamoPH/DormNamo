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
    "rating": 5.0,
    "ratingCount": 1,
    "contact": "+63 955 801 7633",
    "amenities": ["CR inside"],
    "school": "MSU-IIT",
    "description": "Dormitory near MSU-IIT. Contact the owner for rent.",
    "mapsUrl": "https://maps.google.com/?cid=..."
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
| `mapsUrl` | string or `null` | Link to the place on Google Maps |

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

Adding a key to a response never breaks the page; renaming or removing one does, so that needs a change here first.
