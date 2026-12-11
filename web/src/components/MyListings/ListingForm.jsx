import { Suspense, lazy, useState } from "react";
import Dropdown from "../Dropdown/Dropdown.jsx";
import NewPhotos from "./NewPhotos.jsx";
import PhotoStrip from "./PhotoStrip.jsx";
import { SCHOOL_PINS } from "../../data/houses.js";

// the map is fetched only when the form opens, not with the rest of the site
const PinMap = lazy(() => import("../PinMap/PinMap.jsx"));

// Everything a listing needs on the page is optional except the name and the type.
// An empty box means "not published", which is what the database stores: never a guess.
// `type` starts empty on purpose: a pre-picked "Dormitory" gets sent without anyone reading it.
const EMPTY = {
  name: "",
  area: "",
  type: "",
  school: "MSU-IIT",
  rent: "",
  contact: "",
  mapsUrl: "",
  description: "",
  location: null, // { lat, lng } once the owner places the pin
};

const onlyDigits = (s) => s.replace(/\D/g, "");

// "2500" -> "2,500". Separators while typing make a five-digit rent readable; the state keeps
// digits only, so toApi() can send a plain number.
const showRent = (digits) => (digits === "" ? "" : Number(digits).toLocaleString("en-US"));

// Philippine mobiles are written 09XX XXX XXXX, so group 4-3-4 while typing. A landline or a
// half-typed number is not rejected: anything past 11 digits simply trails after the last group.
function showPhone(digits) {
  if (digits.length <= 4) return digits;
  if (digits.length <= 7) return `${digits.slice(0, 4)} ${digits.slice(4)}`;
  return `${digits.slice(0, 4)} ${digits.slice(4, 7)} ${digits.slice(7)}`;
}

// What is wrong, field by field. Checked on every render so the red outline can appear as soon
// as the person leaves a field empty, and the same list decides what submit refuses.
function problems(form) {
  const url = form.mapsUrl.trim();
  return {
    name: form.name.trim().length < 2,
    type: form.type === "",
    mapsUrl: url !== "" && !/^https?:\/\//i.test(url),
  };
}

const MESSAGE = {
  name: "Please write the property name.",
  type: "Please choose a room type.",
  mapsUrl: "The Google Maps link should start with https://.",
};
const ORDER = ["name", "type", "mapsUrl"]; // the first problem is the one we point at

// Text boxes send strings; the API wants a number or null for rent, and null for anything blank.
function toApi(form) {
  const clean = (v) => (v.trim() === "" ? null : v.trim());
  return {
    name: form.name.trim(),
    type: form.type,
    school: form.school,
    area: clean(form.area),
    // blank stays null ("Rate on request"), never 0 and never a guess
    rent: form.rent === "" ? null : Number(form.rent),
    contact: clean(showPhone(form.contact)),
    mapsUrl: clean(form.mapsUrl),
    description: clean(form.description),
    location: form.location, // null takes the pin off
  };
}

// A saved listing as the form holds it: text in every box, digits only for rent and phone.
function fromApi(r) {
  return {
    name: r.name ?? "",
    area: r.area ?? "",
    type: r.type ?? "",
    school: r.school ?? "MSU-IIT",
    rent: r.rent == null ? "" : String(r.rent),
    contact: onlyDigits(r.contact ?? ""),
    mapsUrl: r.mapsUrl ?? "",
    description: r.description ?? "",
    location: r.location ?? null,
  };
}

// Adds a place, or changes one when `listing` is given. `onSubmit(fields, send, files)` does the
// saving; `send` is true when the owner wants it checked now, false to keep it as a private draft,
// and `files` are the photos picked for a new place. It may answer `{ failed }`: photos that did
// not upload. A place that is already sent or live has only one way to finish: saving sends it.
// `mine` (useMyListings) lets an existing place change its photos right here.
export default function ListingForm({ listing, mine, types, schools, areas, isAdmin = false, onSubmit, onDone, onCancel }) {
  const canDraft = !listing || listing.status === "draft";
  const [files, setFiles] = useState([]); // photos for a new place, uploaded once it is saved
  const [form, setForm] = useState(() => (listing ? fromApi(listing) : EMPTY));
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [tried, setTried] = useState(false); // Add listing was pressed at least once
  const [left, setLeft] = useState({}); // fields the person has been in and left
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });
  const leave = (key) => () => setLeft((l) => ({ ...l, [key]: true }));

  const wrong = problems(form);
  // An untouched form must not look like an error, so red waits for a submit or for the
  // person to leave that field.
  const bad = (key) => ((tried || left[key]) && wrong[key] ? "lf-bad" : "");

  // Enter in a text box, or the main button, sends it to be checked; "Save as draft" does not.
  async function submit(e, send = true) {
    e.preventDefault();
    setTried(true);
    const first = ORDER.find((key) => wrong[key]);
    if (first) {
      setError(MESSAGE[first]);
      // Dropdown names its button `<id>Btn`, so the same line works for a box and a dropdown.
      document.getElementById(first === "type" ? "lfTypeBtn" : `lf-${first}`)?.focus();
      return;
    }
    setBusy(true);
    setError("");
    try {
      const result = await onSubmit(toApi(form), send, files);
      onDone(send, result?.failed ?? 0);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  // In a scrolling box, a menu opened right at its bottom edge would be cut off. This runs
  // on the click or key press that is about to open one (the DOM still says closed, because
  // React has not re-rendered yet) and lifts the field into the middle first. The Dropdown is
  // shared with the hero, so the fix lives here instead of in it.
  function roomForMenu(e) {
    const field = e.currentTarget;
    const dd = field.querySelector(".lf-dd");
    if (!dd.contains(e.target) || dd.classList.contains("is-open")) return;
    const dialog = field.closest("dialog");
    if (!dialog) return; // on a page the window scrolls, and the menu has room
    const below = dialog.getBoundingClientRect().bottom - dd.getBoundingClientRect().bottom;
    if (below < 250) field.scrollIntoView({ block: "center" }); // 250 = the list's own max height
  }

  const typeOptions = [{ value: "", label: "Choose a room type" }, ...types.map((t) => ({ value: t, label: t }))];
  const schoolOptions = schools.map((s) => ({ value: s, label: s }));

  return (
    // noValidate: the browser's own bubble would hide our message and the red outlines
    <form className="lf" onSubmit={submit} noValidate>
      <p className="lf-note">
        {canDraft
          ? "Save it as a draft to finish later, or submit it to be checked. Students see it once it is approved."
          : "Changes are checked before students see them."}
      </p>
      {/* the admin's reason stays in view while the owner fixes what it asks for */}
      {listing?.reviewNote && (
        <p className="lf-warn">
          <strong>Sent back:</strong> {listing.reviewNote}
        </p>
      )}
      {/* a live listing leaves the site while the change is checked: say so before, not after */}
      {listing?.status === "published" && !isAdmin && (
        <p className="lf-warn">Saving takes this place off the site until the change has been checked.</p>
      )}

      <div className="lf-row">
        <label className="lf-field">
          <span>
            Property name{" "}
            <span className="lf-req" aria-hidden="true">
              *
            </span>
          </span>
          <input
            id="lf-name"
            className={bad("name")}
            value={form.name}
            onChange={set("name")}
            onBlur={leave("name")}
            required
            aria-required="true"
            minLength={2}
            maxLength={120}
            placeholder="e.g. Sunrise Boarding House"
          />
        </label>
        {/* a div, not a label: a label must not wrap a button, and the dropdown is a button */}
        <div className="lf-field" onClick={roomForMenu} onKeyDown={roomForMenu}>
          <span id="lfTypeL">
            Room type{" "}
            <span className="lf-req" aria-hidden="true">
              *
            </span>
            {/* the asterisk is decoration; this is what a screen reader hears */}
            <span className="visually-hidden">(required)</span>
          </span>
          <Dropdown
            id="lfType"
            labelId="lfTypeL"
            className={`lf-dd ${form.type === "" ? "lf-dd-empty" : ""} ${bad("type")}`}
            options={typeOptions}
            value={form.type}
            onChange={(type) => {
              setForm({ ...form, type });
              setLeft((l) => ({ ...l, type: true }));
            }}
          />
        </div>
      </div>

      <label className="lf-field">
        <span>
          Area <small>purok, street or barangay</small>
        </span>
        <input list="lf-areas" value={form.area} onChange={set("area")} maxLength={120} placeholder="e.g. Purok 4, Tibanga" />
        {/* suggestions are the areas already on the site, so nothing is invented */}
        <datalist id="lf-areas">
          {areas.map((a) => (
            <option key={a} value={a} />
          ))}
        </datalist>
      </label>

      {/* every listing is in Iligan, so the city is shown rather than asked for */}
      <p className="lf-place">Iligan City · Lanao del Norte · Region X (Northern Mindanao) · ZIP 9200</p>

      <div className="lf-row">
        <label className="lf-field">
          <span>
            Monthly rent <small>in pesos</small>
          </span>
          {/* type="text", because a number input cannot hold the commas; only digits are kept,
              and the leading zeros go so "0" can never become a rent of 0 */}
          <input
           
            type="text"
            inputMode="numeric"
            autoComplete="off"
            value={showRent(form.rent)}
            onChange={(e) => setForm({ ...form, rent: onlyDigits(e.target.value).replace(/^0+/, "").slice(0, 7) })}
            placeholder="Leave blank if not set"
          />
          <small className="lf-hint">Left blank, your listing says "Rate on request". We never guess a price.</small>
        </label>
        <div className="lf-field" onClick={roomForMenu} onKeyDown={roomForMenu}>
          <span id="lfNearL">Near</span>
          <Dropdown id="lfNear" labelId="lfNearL" className="lf-dd" options={schoolOptions} value={form.school} onChange={(school) => setForm({ ...form, school })} />
        </div>
      </div>

      {/* a div, not a label: the map holds buttons */}
      <div className="lf-field">
        <span id="lfPinL">
          Pin on the map <small>optional. Students see it, so put it on your gate</small>
        </span>
        <p className="lf-hint">
          {form.location
            ? "Pinned. Drag the pin onto your building if it is not quite there."
            : "Click the map where your place is, or move the map with the arrow keys and press Pin the centre."}
        </p>
        <Suspense fallback={<div className="lf-map-wait" />}>
          <PinMap
            pin={form.location}
            onPick={(location) => setForm({ ...form, location })}
            start={SCHOOL_PINS[form.school]}
            label="Map for placing your pin"
          />
        </Suspense>
      </div>

      <div className="lf-row">
        <label className="lf-field">
          <span>
            Contact number <small>optional</small>
          </span>
          <input
           
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            value={showPhone(form.contact)}
            onChange={(e) => setForm({ ...form, contact: onlyDigits(e.target.value).slice(0, 15) })}
            placeholder="09XX XXX XXXX"
          />
        </label>
        <label className="lf-field">
          <span>
            Google Maps link <small>optional</small>
          </span>
          <input
            id="lf-mapsUrl"
            className={bad("mapsUrl")}
            type="url"
            value={form.mapsUrl}
            onChange={set("mapsUrl")}
            onBlur={leave("mapsUrl")}
            maxLength={500}
            placeholder="https://maps.google.com/..."
          />
        </label>
      </div>

      <label className="lf-field">
        <span>
          Short description <small>optional</small>
        </span>
        <textarea rows={3} value={form.description} onChange={set("description")} maxLength={2000} placeholder="Rooms, rules, what's included in the rent" />
      </label>

      {/* a div, not a label: it holds buttons. An existing place uploads at once; a new one
          keeps the picks until it is saved, since an upload is signed for one listing. */}
      <div className="lf-field">
        <span>
          Photos <small>optional, up to 5. The first is the cover students see</small>
        </span>
        {listing ? <PhotoStrip listing={listing} mine={mine} /> : <NewPhotos files={files} onChange={setFiles} />}
      </div>

      <p className="lf-error" role="alert">
        {error}
      </p>

      <div className="lf-foot">
        <button type="button" className="lf-cancel" onClick={onCancel}>
          Cancel
        </button>
        {canDraft && (
          <button type="button" className="lf-draft" disabled={busy} onClick={(e) => submit(e, false)}>
            Save as draft
          </button>
        )}
        <button type="submit" className="lf-go" disabled={busy}>
          {busy ? (files.length ? "Saving and uploading…" : "Saving…") : canDraft ? "Submit for review" : "Save changes"}
        </button>
      </div>
    </form>
  );
}
