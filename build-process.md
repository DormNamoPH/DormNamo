# How we build DormNamo features

Every feature follows the same path: say what it must do, prove the thinnest working path from the page to the database, then add the rest. That way we never debug the setup and a feature at the same time.

## Step 1: write down what the site must do

The site exists for five actions. A feature that doesn't serve one of them waits.

| # | Core action | Who | Where it lives now |
| --- | --- | --- | --- |
| 1 | Find a room by budget, walk and must-haves | Student | Rooms (`index.html`), the map in the listing dialog |
| 2 | Swipe and get a ranked match | Student | Discover |
| 3 | Message a landowner and agree a deal | Both | Messages |
| 4 | List a place | Landowner | My listings, "Add your property" on Rooms |
| 5 | Ask Namo about rooms | Student | Ask Namo on every page |

This list is a draft read from the code. The team confirms or changes it before the map revamp starts, because the map's job comes from action 1: getting a student to the right room near campus.

## Step 2: prove the chain once per kind of data

The chain is page → Supabase (or the worker) → database, and back to the page. For DormNamo it is already proven for some data and not for others:

| Data | Chain proven? | Source today |
| --- | --- | --- |
| Accounts and profiles | Yes | Supabase (`profiles`, `public_profiles`) |
| Nearby places | Yes | Worker (`/nearby`) and the OSM snapshot |
| Listings | No | `shared/js/data/data.js` and `localStorage` |
| Saved state, messages, comments, hearts | No | `localStorage` |

Listings come next, because every core action reads them. The thin skeleton is:

1. Put a few listings in the existing `listings` table.
2. On page load, read them through `DB.ready()` and merge them into `HOUSES`, the same way `Listings.apply()` merges owner listings today.
3. If Supabase is not configured, slow or failing, keep `data.js` so the Rooms page is never empty.
4. Show one listing on Rooms that only exists in the database. When it appears, the chain works.

Nothing else changes in this step: no new UI, no photo upload, no owner editing.

One open question to settle first: the `listings` table has no columns for the Google Maps fields in `data.js` (rating `r`, rating count `rc`, distance `d`, verified `v`, reviews `rev`). Either add them in a new migration, or keep the Google places in `data.js` and put only owner listings in the database.

## Step 3: repeat the pattern for each feature

Each later feature is the same loop on a proven chain:

1. Name the core action it serves.
2. Change the database through a migration (`supabase/migrations/`), grant it in `07_grants`, add a rule check to `supabase/tests/rules.mjs`, then `npm run db:bundle` and `npm run db:test`.
3. Move the browser module onto it while keeping its API, with the `localStorage` fallback.
4. Add or extend a test in `tests/`, then `npm test`.
5. Check the page at desktop and 360 px.

The order after listings is the one already planned: photos, then saved state, messages, comments and hearts.

## Who does what

| Step | Agent |
| --- | --- |
| Migration, rules and their checks | `db-migrations` |
| Browser module and page | `frontend-dev` |
| Worker changes | `backend-dev` |
| Tests | `test-writer` |
| Review before merging | `security-reviewer` |

Agents work one feature at a time, in the order above, and the review runs on the finished diff.
