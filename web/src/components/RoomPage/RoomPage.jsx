import { useLayoutEffect, useRef } from "react";
import Icon from "../Icon/Icon.jsx";
import ListingDetails from "../ListingDetails/ListingDetails.jsx";
import { backToRooms } from "../../hooks/useRoute.js";
import "./RoomPage.css";

// One dorm, on its own page, reached at #/room/<id>. The same component serves every listing:
// the id in the address decides which one. A link can be shared, and Back works.
export default function RoomPage({ listing: h, ready, saved, onToggleSave, user, isMine, onAuth }) {
  const title = useRef(null);

  // Arriving at a room starts at the top of it, not wherever the grid was left. This has to
  // happen before the browser paints, or the new page shows for one frame at the old scroll
  // position and then snaps up, which is the lurch. useLayoutEffect runs in time;
  // useEffect does not. Instant, never smooth: animating 1500px of someone else's page is
  // slower and more disorienting than simply being at the top.
  useLayoutEffect(() => {
    scrollTo({ top: 0, behavior: "instant" });
    title.current?.focus({ preventScroll: true });
  }, [h?.id]);

  if (!h) {
    return (
      <section className="rp rp-missing">
        <div className="rp-in">
          {/* While the listings are still loading, saying "not found" would be a lie. */}
          <h1 tabIndex={-1} ref={title}>
            {ready ? "That room is not here" : "Finding that room…"}
          </h1>
          {ready && (
            <p>
              It may have been taken down, or the link may be wrong. The rooms that are up are all on
              the home page.
            </p>
          )}
          <a className="btn btn-blue" href="#/">
            See every room
          </a>
        </div>
      </section>
    );
  }

  return (
    <section className="rp">
      <div className="rp-in">
        <nav className="rp-back" aria-label="Breadcrumb">
          {/* a real link (it opens in a new tab too); a plain click goes back to the list, see backToRooms */}
          <a
            href="#rooms"
            onClick={(e) => {
              if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
              e.preventDefault();
              backToRooms();
            }}
          >
            <Icon name="chevron" className="rp-back-ic" />
            All rooms
          </a>
        </nav>

        {/* the page's own heading is the listing name, inside ListingDetails */}
        <h1 className="visually-hidden" tabIndex={-1} ref={title}>
          {h.n}
        </h1>

        <ListingDetails listing={h} saved={saved} onToggleSave={onToggleSave} user={user} isMine={isMine} onAuth={onAuth} />

        <p className="rp-foot">
          <button type="button" className="rp-foot-back" onClick={backToRooms}>
            Back to all rooms
          </button>
        </p>
      </div>
    </section>
  );
}
