import { useEffect, useRef, useState } from "react";
import Icon from "../Icon/Icon.jsx";
import ListingForm from "./ListingForm.jsx";
import PhotoStrip from "./PhotoStrip.jsx";
import { formatPeso } from "../../lib/format.js";
import "./MyListings.css";

// What each status means to the person who added the place.
const STATUS = {
  published: { label: "Live", note: "Students can see this." },
  pending: { label: "Waiting to be checked", note: "Not on the site yet." },
  draft: { label: "Draft", note: "Only you can see this." },
};

// The owner's own places, and the form for adding one. `open` is true or false;
// inside, `view` is "list" or "add".
export default function MyListings({ open, onClose, mine, types, schools, areas }) {
  const dialogRef = useRef(null);
  const [view, setView] = useState("list");
  const [added, setAdded] = useState(false); // show "saved" once, after adding

  useEffect(() => {
    const dialog = dialogRef.current;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  function handleClose() {
    setView("list");
    setAdded(false);
    onClose();
  }

  const onBackdrop = (e) => e.target === dialogRef.current && dialogRef.current.close();

  return (
    <dialog className="mine" ref={dialogRef} aria-labelledby="mineTitle" onClose={handleClose} onClick={onBackdrop}>
      <button className="dlg-x" type="button" aria-label="Close" onClick={() => dialogRef.current.close()}>
        <Icon name="close" />
      </button>

      <div className="mine-body">
        <h2 id="mineTitle">{view === "add" ? "Add your property" : "My listings"}</h2>

        {view === "add" ? (
          <ListingForm
            types={types}
            schools={schools}
            areas={areas}
            onAdd={mine.add}
            onDone={() => {
              setAdded(true);
              setView("list");
            }}
            onCancel={() => setView("list")}
          />
        ) : (
          <>
            {added && (
              <p className="mine-saved" role="status">
                Saved. It goes on the site once it has been checked.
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
                        <h3>{r.name}</h3>
                        <span className={`mine-chip mine-chip-${r.status}`}>{s.label}</span>
                      </div>
                      <p className="mine-meta">{r.area ? `${r.type} · ${r.area}` : r.type}</p>
                      <p className="mine-rent">{r.rent == null ? "Rate on request" : `${formatPeso(r.rent)}/month`}</p>
                      <p className="mine-note">{s.note}</p>
                      <PhotoStrip listing={r} mine={mine} />
                    </li>
                  );
                })}
              </ul>
            )}

            <button
              type="button"
              className="mine-add"
              onClick={() => {
                setAdded(false);
                setView("add");
              }}
            >
              <Icon name="plus" />
              Add a place
            </button>
          </>
        )}
      </div>
    </dialog>
  );
}
