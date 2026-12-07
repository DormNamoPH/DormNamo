# CLAUDE2.md

Guidance for the map revamp on branch `main-2.0`. It adds to CLAUDE.md and does not replace it: read the "Maps and nearby places" section and the walking-routes convention there first. Delete this file, and the `@CLAUDE2.md` line in CLAUDE.md, when the branch merges.

## Scope

The map in the listing dialog: `shared/js/maps/maps.js` (`DNMaps`, ~1,150 lines), `shared/js/maps/nearby-core.js` (pure logic, UMD) and `shared/css/components/maps.css`. The pin tool (`pin/`) shares `maps.js` and `maps.css`, so a change there must still work on `pin/index.html`.

The goals of the revamp are not decided yet. The Figma file "DormNamo" is empty, so there is no design to follow; ask before inventing one.

## Contracts that must survive

- **Public API.** `details.js` calls `DNMaps.section(h)` while building the dialog HTML and `DNMaps.mount(h)` ~300 ms after `showModal()`. `pin-tool.js` uses `DNMaps.loadLeaflet()` and `DNMaps.PIN_DRAFTS`. `nearby` and `applyPins` are also exported. Keep these names and signatures, or update every caller in the same change.
- **Fails soft.** No key, no coordinates, a slow or failing Overpass, OSRM or worker: the dialog still opens and shows a message.
- **Providers.** Leaflet + OpenStreetMap with no Maps key (the live setup); Google only with keys. With Google, one `google.maps.Map` per page, its canvas moved between dialogs, because each new Map is a billed load.
- **Data order.** Pins win (`pins.js`, then `dn:pinDrafts`, then `lat`/`lng` in `data.js`). Nearby places come from `nearby-snapshot.js` while the pin hasn't moved; live Overpass is a fallback. Results are memoized and kept in `sessionStorage` for an hour.
- **Credits.** "© OpenStreetMap contributors" and "Routes © FOSSGIS / OSRM" stay visible.
- **Links.** `open` is shadowed by `details.js`: open URLs with `openLink` (an `<a target=_blank>`), never `open()` or an inline `onclick`.
- **Escaping.** Place names and addresses from OSM or Google go through `esc()` before `innerHTML`.
- **Phones.** No sideways scroll at 360 and 390 px; the map must not trap page scrolling on touch.
- **nearby-core.js** stays free of the DOM and of ES-module syntax: the worker and tests import it as CommonJS.

## Checks

- `npm test`, mainly `tests/nearby-core.test.mjs`, `tests/osm.test.mjs` and `tests/worker.test.mjs`. New parsing or formatting logic goes in `nearby-core.js` with a test there.
- Open a listing dialog on Rooms and Discover, and the pin tool, through Live Server, at desktop and 360 px.
- If the worker's `/nearby` response changes, update `worker/nearby.mjs` and `tests/worker.test.mjs` together, then `npm run worker:deploy`.

## Agents

`frontend-dev` builds, `test-writer` extends the tests above, `security-reviewer` checks the diff (escaping, links, new third-party scripts or tiles). `backend-dev` only if the worker changes.
