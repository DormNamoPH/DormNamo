# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

DormNamo helps students find rooms near MSU-IIT, Iligan City, and lets landowners list them. This repo is the rebuild on branch `revamp`; the original site lives on `main` and must not be touched. The owner is a first-year BSCS student: keep code short, readable and commented for why, not what.

Docs: `docs/specs.md` (plan, data model, API, milestones), `docs/architecture.md` (backend explained), `docs/frontend-explained.md` (React explained), `docs/build-process.md`.

## Layout and commands

- `web/`: frontend, Vite + React, JSX only (no TypeScript yet).
  - `cd web && npm run dev` serves on http://localhost:5173 and proxies `/api` to the backend.
  - `npm run build` outputs `web/dist`; `npm run lint` runs oxlint. Both must pass.
  - `src/components/<Name>/<Name>.jsx` + `<Name>.css`, `src/hooks/` (`use*`), `src/lib/` (pure logic: filters, sort, formatting), `src/data/houses.js` (the 13 listings), `src/styles/` (tokens, fonts, base).
  - Shared page state (filters, open dialog) lives in `App.jsx` and flows down as props.
- `server/`: backend, Node + Hono + `pg` on local PostgreSQL 19 (database and user `dormnamo`).
  - `cd server && npm run dev` serves on http://localhost:8787. Secrets in `server/.env` (git-ignored; restart after changing it).
  - Migrations: numbered `server/sql/00N_name.sql`, run by the owner with `psql -U dormnamo -d dormnamo -h localhost -f ...`. Never edit one that has run; fix forward with a new file.
- Root `index.html`, `shared/`, `img/`, `health.html`: the old static site, kept only until the React version is accepted. Don't build on it.

No test runner yet. Verify UI with Playwright (Chromium) at 1440, 1024, 390 and 360 px.

## Rules

- **Never invent rent.** No published rent is `null` and shows "Rate on request"; with a budget filter on, those listings are hidden, not guessed into range.
- **Distances are straight-line** from campus. Never call them walking distances.
- **Server is the authority.** The browser never talks to the database; the server checks login, ownership and every field (zod, planned). SQL always uses `$1` placeholders.
- **No `dangerouslySetInnerHTML`.** Listing text comes from owners and outside sources.
- **No new libraries without the owner's approval.** Suggest options with a recommendation and trade-offs first. Frontend is `react` + `react-dom` only.
- **`USE_API = false`** in `web/src/hooks/useListings.js` until migrations 002/003 give the table every card field; it falls back to `houses.js` when the API fails.
- **Look:** Apple-style restraint with the DormNamo blue and gold; Bricolage Grotesque headings, Figtree text, self-hosted. Gold marks the one main action per screen. No sideways scroll at 360 and 390 px. Keyboard and screen-reader support stays as built (dropdowns, dialog, moving strip with pause).
- Don't commit or push unless asked.

## Agents

The owner names the agent to use; otherwise do the work directly. `frontend-dev` for `web/`, `backend-dev` for `server/`, `db-migrations` for `server/sql/`, `test-writer` for tests, `security-reviewer` to check a diff.
