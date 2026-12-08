# How we build DormNamo features

Every feature follows the same path: say what it must do, prove the thinnest working path from the page to the database, then add the rest. That way we never debug the setup and a feature at the same time.

## Step 1: write down what the site must do

The site exists for a few actions. A feature that doesn't serve one of them waits.

| # | Core action | Who | Where it lives now |
| --- | --- | --- | --- |
| 1 | Find a room by school, distance, budget and must-haves | Student | Rooms and the room page |
| 2 | Message a landowner and agree a deal | Both | Messages: chats, offers, the tenants' group |
| 3 | List a place | Landowner | Landowners page (`#/landowners`) |
| 4 | Keep the site honest | Admin, everyone | Review (approve, send back) and Reports |

Matching ("swipe and get a ranked match") and Ask Namo were actions of the old site. They are not rebuilt yet.

## Step 2: prove the chain once per kind of data

The chain is page → Hono route → PostgreSQL, and back to the page. It is proven for:

| Data | Chain proven? | Source today |
| --- | --- | --- |
| Listings | Yes | `/api/listings`, with `houses.js` shown first and kept if the API is down |
| Accounts | Yes | Better Auth (`/api/auth/*`, `/api/me`) |
| Photos | Yes | Cloudinary, recorded in `listing_photos` |
| Messages, offers, groups | Yes | `/api/threads` |
| Reports | Yes | `/api/reports` |
| Saved hearts | No, by choice | `localStorage` in the browser |

## Step 3: repeat the pattern for each feature

Each later feature is the same loop on a proven chain:

1. Name the core action it serves.
2. Change the database with a new numbered file in `server/sql/`. The owner runs it with `psql`; a file that has run is never edited.
3. Add the route in `server/`, with a zod schema in `schemas.js` and `$1` placeholders in SQL. Update `docs/api.md` and `docs/schema.md`.
4. Build the page side in `web/`: a hook in `src/hooks/` for the fetching, pure logic in `src/lib/`, the component in `src/components/`.
5. If it changes what is stored or who sees it, change `Privacy.jsx` in the same commit.
6. `npm run lint` and `npm run build` in `web/`, then check with Playwright at 1440, 1024, 390 and 360 px. Test accounts are deleted afterwards.

## Who does what

| Step | Agent |
| --- | --- |
| Migration | `db-migrations` |
| Page and components | `frontend-dev` |
| Server routes | `backend-dev` |
| Tests | `test-writer` |
| Review before merging | `security-reviewer` |

The owner names the agent; otherwise the work is done directly. Agents work one feature at a time, and the review runs on the finished diff.
