
import { lazy, Suspense, useMemo, useState } from "react";
import Dropdown from "../Dropdown/Dropdown.jsx";
import Icon from "../Icon/Icon.jsx";
import Filters from "./Filters.jsx";
import RoomCard from "./RoomCard.jsx";
import { SORTS, filterAndSort, loosenHint } from "../../lib/filters.js";
import { samplePhotoFor } from "../../lib/photos.js";
import { blend, learnTaste, tasteReason, tasteSentence, tasteSummary } from "../../lib/taste.js";
import { forgetTaste, readTaste } from "../../hooks/useDiscover.js";
import "./Rooms.css";

// the map brings Leaflet with it: fetched only when someone switches to it
const RoomsMap = lazy(() => import("../RoomsMap/RoomsMap.jsx"));

// The Rooms section: filter panel on the left, results on the right (stacked on phones).
// It owns no filter state; App passes the filters down and gets changes back through onFilter.
export default function Rooms({ listings, filters, onFilter, searchText, onSearchText, onReset, saved, roomTypes, top, distTop, titleRef }) {
  const [forgotAt, setForgotAt] = useState(0); // goes up on "Forget what I like", to learn again
  const forYou = filters.sort === "fy";
  // "For you": the taste neuron (lib/taste.js), trained when this order is chosen, not on every
  // heart, so a card never jumps away from under the pointer that saved it.
  const taste = useMemo(
    () => (forYou ? learnTaste(listings, { liked: saved.ids, ...readTaste() }) : null),
    // listings and saved.ids left out on purpose, see above; the school changes every distance
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [forYou, forgotAt, saved.ready, filters.near, listings.length],
  );
  let shown = filterAndSort(listings, filters); // "fy" arrives here in Recommended order
  if (taste?.say) {
    // the neuron gets its share; Recommended's order keeps the rest
    const rank = new Map(shown.map((h, i) => [h.id, 1 - i / Math.max(1, shown.length)]));
    // a room the student said "Not for me" to goes last, whatever the scores: they told us
    const hid = new Set(taste.passed);
    const score = (h) => (hid.has(h.id) ? -1 : blend(taste, h, rank.get(h.id)));
    shown = [...shown].sort((a, b) => score(b) - score(a));
  }
  const [view, setView] = useState("list"); // "list" or "map": the same results, two ways
  const unpinned = shown.filter((h) => !h.pin).length;

  function showAll() {
    onReset();
    titleRef.current.focus({ preventScroll: true }); // the button hides itself, so focus moves here
  }

  return (
    <section className="rooms" id="rooms" aria-labelledby="rooms-title">
      <div className="wrap">
        <div className="sh">
          <h2 id="rooms-title" tabIndex={-1} ref={titleRef}>
            Find your room.
          </h2>
          <span className="h-line" aria-hidden="true"></span>
          <p>Real places near MSU-IIT from Google Maps. Where rent or amenities are not published, we say so instead of guessing.</p>
        </div>

        <div className="finder">
          <Filters
            filters={filters}
            onFilter={onFilter}
            searchText={searchText}
            onSearchText={onSearchText}
            roomTypes={roomTypes}
            top={top}
            distTop={distTop}
            onShowAll={showAll}
          />

          <div className="results">
            <div className="bar">
              <p id="res" aria-live="polite">
                <b>{shown.length}</b>
                {shown.length === 1 ? " place found" : " places found"}
              </p>
              <div className="view-sw" role="group" aria-label="Show results as">
                <button type="button" aria-pressed={view === "list"} onClick={() => setView("list")}>
                  List
                </button>
                <button type="button" aria-pressed={view === "map"} onClick={() => setView("map")}>
                  Map
                </button>
              </div>
              <Dropdown id="sort" labelId="sortL" className="dd sort" options={SORTS} value={filters.sort} onChange={(sort) => onFilter({ sort })}>
                <Icon name="sort" className="sort-i" />
                <span className="sort-l" id="sortL">
                  Sort by
                </span>
              </Dropdown>
            </div>

            {taste && (
              <p className="rm-note fy-note">
                {tasteSentence({ n: taste.n, say: taste.say, ...tasteSummary(taste) })}{" "}
                {taste.n > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      forgetTaste(saved.ids);
                      setForgotAt((n) => n + 1);
                    }}
                  >
                    Forget what I like
                  </button>
                )}
              </p>
            )}

            {view === "map" && shown.length > 0 ? (
              <>
                {/* places nobody has pinned yet are not left out silently */}
                {unpinned > 0 && (
                  <p className="rm-note">
                    {unpinned === shown.length
                      ? "None of these places has been pinned on the map yet. "
                      : `${shown.length - unpinned} of ${shown.length} places are on the map; ${unpinned} not pinned yet. `}
                    <button type="button" onClick={() => setView("list")}>
                      See them all in the list
                    </button>
                  </p>
                )}
                <Suspense fallback={<p className="rm-note">Loading the map…</p>}>
                  <RoomsMap listings={shown} />
                </Suspense>
              </>
            ) : (
              <ul className="grid">
                {shown.map((h) => (
                  <RoomCard
                    key={h.id}
                    listing={h}
                    photo={samplePhotoFor(h)}
                    saved={saved.isSaved(h.id)}
                    onToggleSave={() => saved.toggle(h.id)}
                    why={taste ? tasteReason(taste, h) : null}
                  />
                ))}
              </ul>
            )}

            {shown.length === 0 && (
              <div className="empty">
                <p className="empty-h">Nothing fits all of that.</p>
                <p id="emptyMsg">{loosenHint(listings, filters)}</p>
                <button className="btn btn-outline" type="button" onClick={showAll}>
                  Show all rooms
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
