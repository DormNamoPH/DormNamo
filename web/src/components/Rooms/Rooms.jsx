
import Dropdown from "../Dropdown/Dropdown.jsx";
import Icon from "../Icon/Icon.jsx";
import Filters from "./Filters.jsx";
import RoomCard from "./RoomCard.jsx";
import { SORTS, filterAndSort, loosenHint } from "../../lib/filters.js";
import { samplePhotoFor } from "../../lib/photos.js";
import "./Rooms.css";

// The Rooms section: filter panel on the left, results on the right (stacked on phones).
// It owns no filter state; App passes the filters down and gets changes back through onFilter.
export default function Rooms({ listings, filters, onFilter, searchText, onSearchText, onReset, saved, roomTypes, top, distTop, titleRef }) {
  const shown = filterAndSort(listings, filters);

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
              <Dropdown id="sort" labelId="sortL" className="dd sort" options={SORTS} value={filters.sort} onChange={(sort) => onFilter({ sort })}>
                <Icon name="sort" className="sort-i" />
                <span className="sort-l" id="sortL">
                  Sort by
                </span>
              </Dropdown>
            </div>

            <ul className="grid">
              {shown.map((h) => (
                <RoomCard
                  key={h.id}
                  listing={h}
                  photo={samplePhotoFor(h)}
                  saved={saved.isSaved(h.id)}
                  onToggleSave={() => saved.toggle(h.id)}
                />
              ))}
            </ul>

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
