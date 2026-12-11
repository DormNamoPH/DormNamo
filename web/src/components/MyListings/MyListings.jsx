import { useLayoutEffect, useRef, useState } from "react";
import Icon from "../Icon/Icon.jsx";
import ListingForm from "./ListingForm.jsx";
import PhotoStrip from "./PhotoStrip.jsx";
import { formatPeso } from "../../lib/format.js";
import { go } from "../../hooks/useRoute.js";
import Skeleton from "../Skeleton/Skeleton.jsx";
import "./MyListings.css";

// What each status means to the person who added the place.
const STATUS = {
  published: { label: "Live", note: "Students can see this." },
  pending: { label: "Waiting to be checked", note: "Not on the site yet." },
  draft: { label: "Draft", note: "Only you can see this. Submit it when it is ready." },
};
// A draft the admin sent back carries the reason; it reads differently from a fresh draft.
const SENT_BACK = { label: "Sent back", note: "Fix what the note asks, then submit it again." };

const HOME = "#/landowners";

// The Landowners page, at #/landowners. A landowner sees their own places and can add or change
// one; anyone else sees how to start. `view` comes from the address: "list", "new" or "edit".
export default function MyListings({ user, isOwner, onAuth, mine, view, editId, types, schools, areas, onChanged }) {
  const title = useRef(null);
  const [notice, setNotice] = useState(""); // "Saved..." once, after a form is sent
  const [sending, setSending] = useState(null); // id of the draft being submitted right now
  const [listError, setListError] = useState("");
  const [asking, setAsking] = useState(null); // id of the place whose "Delete?" is showing
  const [deleting, setDeleting] = useState(null); // id of the place being deleted right now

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
            <button type="button" className="mine-add" onClick={() => onAuth("signup", "owner")}>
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

  async function sendDraft(r) {
    setSending(r.id);
    setListError("");
    setNotice("");
    try {
      await mine.submit(r.id);
      setNotice(`${r.name} is sent. It goes on the site once it has been checked.`);
    } catch (err) {
      setListError(err.message);
    } finally {
      setSending(null);
    }
  }

  async function deletePlace(r) {
    setDeleting(r.id);
    setListError("");
    try {
      await mine.remove(r.id);
      setAsking(null);
      setNotice(`${r.name} is deleted.`);
      onChanged(); // a live place leaves the public list
      title.current?.focus({ preventScroll: true }); // its card is gone, so focus goes to the top
    } catch (err) {
      setListError(err.message);
    } finally {
      setDeleting(null);
    }
  }

  // A new place with photos: saved as a draft first, photos uploaded, and only then sent, so
  // it never sits in the admin's queue without the photos it is being judged on. A photo that
  // fails does not undo the place; the message says how many to add again.
  async function addWithPhotos(fields, send, files) {
    const created = await mine.add(fields, files.length > 0 || !send);
    let failed = 0;
    for (const file of files) {
      try {
        await mine.addPhoto(created.id, file);
      } catch {
        failed += 1;
      }
    }
    if (send && files.length) await mine.submit(created.id);
    return { failed };
  }

  const photoTrouble = (failed) =>
    failed ? ` ${failed} photo${failed === 1 ? "" : "s"} did not upload: add ${failed === 1 ? "it" : "them"} again below.` : "";

  // Adding and changing both end here. `sent` says whether it went to be checked.
  // an admin's change goes live at once (see PATCH /api/listings/:id)
  const isAdmin = user?.role === "admin";
  const SAVED = {
    new: (sent) => (sent ? "Sent. It goes on the site once it has been checked." : "Saved as a draft. Only you can see it."),
    edit: (sent) =>
      isAdmin ? "Saved. Admin changes go live at once." : sent ? "Saved and sent. It shows on the site once it has been checked." : "Draft saved. Only you can see it.",
  };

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
              mine={mine}
              onSubmit={addWithPhotos}
              onDone={(sent, failed) => done(SAVED.new(sent) + photoTrouble(failed))}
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
                mine={mine}
                types={types}
                schools={schools}
                areas={areas}
                isAdmin={isAdmin}
                onSubmit={async (fields, send) => {
                  await mine.save(editing.id, fields);
                  // a draft is only sent when asked; a sent or live place was sent by saving
                  if (send && editing.status === "draft") await mine.submit(editing.id);
                }}
                onDone={(sent) => done(SAVED.edit(sent))}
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

            {listError && (
              <p className="lf-error" role="alert">
                {listError}
              </p>
            )}

            {!mine.ready && <Skeleton kind="cards" rows={2} label="Loading your places" />}

            {mine.ready && mine.rows.length === 0 && (
              <p className="mine-empty">
                You have not added a place yet. Adding one is free, and students find you by distance, not by luck.
              </p>
            )}

            {mine.rows.length > 0 && (
              <ul className="mine-list">
                {mine.rows.map((r) => {
                  const s = r.status === "draft" && r.reviewNote ? SENT_BACK : (STATUS[r.status] ?? STATUS.pending);
                  return (
                    <li key={r.id}>
                      <div className="mine-head">
                        <h2>{r.name}</h2>
                        <span className={`mine-chip mine-chip-${r.reviewNote ? "back" : r.status}`}>{s.label}</span>
                      </div>
                      <p className="mine-meta">
                        {[r.type, r.area, !r.location && "No pin on the map yet"].filter(Boolean).join(" · ")}
                      </p>
                      {/* only an admin sees these: places taken from Google Maps, with nobody else to edit them */}
                      {!r.canMessage && <p className="mine-note">From Google Maps. No landowner on DormNamo, so you look after it.</p>}
                      <p className="mine-rent">{r.rent == null ? "Rate on request" : `${formatPeso(r.rent)}/month`}</p>
                      <p className="mine-note">{s.note}</p>
                      {r.reviewNote && (
                        <p className="lf-warn mine-reason">
                          <strong>Why it was sent back:</strong> {r.reviewNote}
                        </p>
                      )}
                      <PhotoStrip listing={r} mine={mine} />
                      <div className="mine-actions">
                        <a className="mine-edit" href={`#/landowners/${r.id}/edit`} onClick={() => setNotice("")}>
                          Edit details
                          <span className="visually-hidden">{` of ${r.name}`}</span>
                        </a>
                        {r.status === "draft" && (
                          <button type="button" className="mine-send" disabled={sending === r.id} onClick={() => sendDraft(r)}>
                            {sending === r.id ? "Sending…" : "Submit for review"}
                            <span className="visually-hidden">{`: ${r.name}`}</span>
                          </button>
                        )}
                        {/* not on the places from Google Maps: the page's own copy would still show them */}
                        {r.canMessage && asking !== r.id && (
                          <button
                            type="button"
                            className="mine-del"
                            onClick={() => {
                              setNotice("");
                              setListError("");
                              setAsking(r.id);
                            }}
                          >
                            Delete
                            <span className="visually-hidden">{` ${r.name}`}</span>
                          </button>
                        )}
                      </div>
                      {asking === r.id && (
                        // the question is read out as soon as it shows (role=alert); focus starts on the safe choice
                        <div className="mine-confirm" role="group" aria-labelledby={`del-q-${r.id}`}>
                          <p id={`del-q-${r.id}`} role="alert">
                            <strong>Are you sure you want to delete {r.name}?</strong> Its photos and any chats with
                            students about it are deleted too. This cannot be undone.
                          </p>
                          <div className="mine-confirm-acts">
                            <button
                              type="button"
                              className="mine-del-yes"
                              disabled={deleting === r.id}
                              onClick={() => deletePlace(r)}
                            >
                              {deleting === r.id ? "Deleting…" : "Yes, delete it"}
                            </button>
                            <button
                              type="button"
                              className="mine-del-no"
                              autoFocus
                              disabled={deleting === r.id}
                              onClick={() => setAsking(null)}
                            >
                              Keep it
                            </button>
                          </div>
                        </div>
                      )}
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
