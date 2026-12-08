import { useLayoutEffect, useRef, useState } from "react";
import Icon from "../Icon/Icon.jsx";
import ListingForm from "./ListingForm.jsx";
import PhotoStrip from "./PhotoStrip.jsx";
import { formatPeso } from "../../lib/format.js";
import { go } from "../../hooks/useRoute.js";
import "./MyListings.css";

// What each status means to the person who added the place.
const STATUS = {
  published: { label: "Live", note: "Students can see this." },
  pending: { label: "Waiting to be checked", note: "Not on the site yet." },
  draft: { label: "Draft", note: "Only you can see this." },
};

const HOME = "#/landowners";

// The Landowners page, at #/landowners. A landowner sees their own places and can add or change
// one; anyone else sees how to start. `view` comes from the address: "list", "new" or "edit".
export default function MyListings({ user, isOwner, onAuth, mine, view, editId, types, schools, areas, onChanged }) {
  const title = useRef(null);
  const [notice, setNotice] = useState(""); // "Saved..." once, after a form is sent

  // Each view starts at the top with its heading focused, before the browser paints (no lurch).
  useLayoutEffect(() => {
    scrollTo({ top: 0, behavior: "instant" });
    title.current?.focus({ preventScroll: true });
  }, [view, editId]);

  // Not a landowner: what listing here gets you, and the one step to start.
  if (!isOwner) {
    return (
      <section className="lo">
        <div className="lo-in lo-pitch">
          <h1 tabIndex={-1} ref={title}>
            List your place near campus
          </h1>
          <p className="lo-lead">
            It is free. Students compare places by rent and straight-line distance from campus, so a
            clear listing with real photos is the one that gets found.
          </p>
          {user && <p className="lo-lead">Your account is set up for finding rooms. Listing a place needs a landowner account.</p>}
          <div className="lo-actions">
            <button type="button" className="mine-add" onClick={() => onAuth("signup")}>
              Create a landowner account
            </button>
            {!user && (
              <button type="button" className="lo-link" onClick={() => onAuth("signin")}>
                I already have one: sign in
              </button>
            )}
          </div>
        </div>
      </section>
    );
  }

  const editing = view === "edit" ? mine.rows.find((r) => r.id === editId) : null;

  function done(message) {
    setNotice(message);
    onChanged(); // the public list may have changed: a live place goes back to pending
    go(HOME);
  }

  return (
    <section className="lo">
      <div className="lo-in">
        {view !== "list" && (
          <p className="lo-back">
            <a href={HOME}>
              <Icon name="chevron" className="lo-back-ic" />
              Your listings
            </a>
          </p>
        )}

        {view === "new" && (
          <>
            <h1 tabIndex={-1} ref={title}>
              Add your place
            </h1>
            <ListingForm
              types={types}
              schools={schools}
              areas={areas}
              onSubmit={mine.add}
              onDone={() => done("Saved. It goes on the site once it has been checked.")}
              onCancel={() => go(HOME)}
            />
          </>
        )}

        {view === "edit" && (
          <>
            <h1 tabIndex={-1} ref={title}>
              {editing ? `Edit ${editing.name}` : mine.ready ? "That place is not yours to edit" : "Loading…"}
            </h1>
            {editing && (
              <ListingForm
                key={editing.id}
                listing={editing}
                types={types}
                schools={schools}
                areas={areas}
                onSubmit={(fields) => mine.save(editing.id, fields)}
                onDone={() => done("Changes saved. They show on the site once they have been checked.")}
                onCancel={() => go(HOME)}
              />
            )}
          </>
        )}

        {view === "list" && (
          <>
            <div className="lo-head">
              <h1 tabIndex={-1} ref={title}>
                Your listings
              </h1>
              {/* the one main action on this screen, so it is the gold one */}
              <button
                type="button"
                className="mine-add"
                onClick={() => {
                  setNotice("");
                  go("#/landowners/new");
                }}
              >
                <Icon name="plus" />
                Add a place
              </button>
            </div>

            {notice && (
              <p className="mine-saved" role="status">
                {notice}
              </p>
            )}

            {!mine.ready && <p className="mine-empty">Loading…</p>}

            {mine.ready && mine.rows.length === 0 && (
              <p className="mine-empty">
                You have not added a place yet. Adding one is free, and students find you by distance, not by luck.
              </p>
            )}

            {mine.rows.length > 0 && (
              <ul className="mine-list">
                {mine.rows.map((r) => {
                  const s = STATUS[r.status] ?? STATUS.pending;
                  return (
                    <li key={r.id}>
                      <div className="mine-head">
                        <h2>{r.name}</h2>
                        <span className={`mine-chip mine-chip-${r.status}`}>{s.label}</span>
                      </div>
                      <p className="mine-meta">{r.area ? `${r.type} · ${r.area}` : r.type}</p>
                      <p className="mine-rent">{r.rent == null ? "Rate on request" : `${formatPeso(r.rent)}/month`}</p>
                      <p className="mine-note">{s.note}</p>
                      <PhotoStrip listing={r} mine={mine} />
                      <a className="mine-edit" href={`#/landowners/${r.id}/edit`} onClick={() => setNotice("")}>
                        Edit details
                        <span className="visually-hidden">{` of ${r.name}`}</span>
                      </a>
                    </li>
                  );
                })}
              </ul>
            )}
          </>
        )}
      </div>
    </section>
  );
}
