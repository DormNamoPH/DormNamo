import { useLayoutEffect, useMemo, useRef, useState } from "react";
import Icon from "../Icon/Icon.jsx";
import Prefs from "./Prefs.jsx";
import { markAsked, readPrefs, useDiscover, wasAsked } from "../../hooks/useDiscover.js";
import { isBlank } from "../../lib/ask.js";
import { roomHref } from "../../hooks/useRoute.js";
import { withDistances } from "../../lib/distance.js";
import { formatPeso } from "../../lib/format.js";
import { NO_PREFS, deckFor } from "../../lib/match.js";
import { samplePhotoFor } from "../../lib/photos.js";
import { blend, learnTaste, tasteReason, tasteSummary } from "../../lib/taste.js";
import "./Discover.css";

// Discover: a vertical feed, one room per screen, best match first. Swipe up (or drag with the
// mouse, scroll, or the arrow keys) for the next room. Scrolling past decides nothing,
// so a room is never lost to a fast thumb. Save is the heart (it lands in Saved like any other);
// "Not for me" hides a room in this browser, with Undo. Matching is in lib/match.js.

const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
// keys that move the feed one room; everything else keeps its normal job
const STEP = { ArrowDown: 1, PageDown: 1, j: 1, ArrowUp: -1, PageUp: -1, k: -1 };
// One room's height. It is less than the feed's, because the rooms above and below peek in.
const paneH = (el) => el.firstElementChild?.offsetHeight || el.clientHeight;
const FLICK = 0.5; // px per ms: a mouse drag this fast moves one room however short it was

// One room's screen: the photo on top, the facts below, the actions in a rail on the right
function Pane({ h, m, why, pos, size, place, isSaved, burst, onSave, onLike, onHide, onBurstEnd, onPick }) {
  const own = h.ph?.[0];
  const photo = own ?? samplePhotoFor(h);
  return (
    <article
      className={`dc-pane is-${place}`}
      aria-posinset={pos}
      aria-setsize={size}
      aria-labelledby={`dc-n-${h.id}`}
      onClickCapture={place === "on" ? undefined : onPick}
    >
      <div className="dc-card">
        {/* a double tap on the photo saves, as people expect from a vertical feed */}
        <div className="dc-ph" onDoubleClick={onLike}>
          <img
            src={own ? own.url : photo.src}
            width={photo.width}
            height={photo.height}
            alt={own ? `${h.n}, photo from the owner` : `Example of a student room, not a photo of ${h.n}`}
            draggable="false"
          />
          <span className="dc-match">{m.pct}% match</span>
          <span className="dc-pos">
            {pos} of {size}
            {pos === 1 && (
              <>
                <span className="dc-hint is-touch"> · swipe up</span>
                <span className="dc-hint is-mouse"> · drag up</span>
              </>
            )}
          </span>
          {!own && <span className="dc-ph-l">Example room · not this dorm</span>}
          {burst && (
            <span className="dc-burst" onAnimationEnd={onBurstEnd} aria-hidden="true">
              <Icon name="heart" fill="currentColor" />
            </span>
          )}
        </div>

        <div className="dc-body">
          <div className="dc-info">
            <h2 id={`dc-n-${h.id}`} className="dc-name">
              {h.n}
            </h2>
            <p className="dc-sub">
              {h.t}
              {h.a ? ` · ${h.a}` : ""}
            </p>
            <p className="dc-price">
              {h.p != null ? (
                <>
                  <b>{formatPeso(h.p)}</b> a month
                </>
              ) : (
                <b>Rate on request</b>
              )}
            </p>
            {h.d != null && (
              <p className="dc-far">
                <Icon name="pin" />
                {h.d.toFixed(1)} km straight-line
              </p>
            )}
            <ul className="dc-why">
              {/* what the taste neuron learned comes first, marked with a heart: it is about the student */}
              {why && (
                <li className="dc-learned">
                  <Icon name="heart" />
                  {why}
                </li>
              )}
              {m.reasons.slice(0, why ? 2 : 3).map((r) => (
                <li key={r}>
                  <Icon name="check" />
                  {r}
                </li>
              ))}
            </ul>
            {m.unknown.length > 0 && (
              <p className="dc-unk">
                <Icon name="info" />
                {m.unknown.length === 1 ? "1 detail is" : `${m.unknown.length} details are`} not confirmed. Ask the owner.
              </p>
            )}
          </div>

          <div className="dc-rail">
            <button type="button" className="dc-r is-save" aria-pressed={isSaved} onClick={onSave}>
              <span className="dc-r-i">
                <Icon name="heart" fill={isSaved ? "currentColor" : "none"} />
              </span>
              {isSaved ? "Saved" : "Save"}
              <span className="visually-hidden">{` ${h.n}`}</span>
            </button>
            <a className="dc-r" href={roomHref(h)} draggable="false">
              <span className="dc-r-i">
                <Icon name="info" />
              </span>
              Details
              <span className="visually-hidden">{` of ${h.n}`}</span>
            </a>
            <button type="button" className="dc-r" onClick={onHide}>
              <span className="dc-r-i">
                <Icon name="close" />
              </span>
              Not for me
              <span className="visually-hidden">{`: hide ${h.n}`}</span>
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}

export default function Discover({ listings, saved }) {
  const d = useDiscover();
  const [tab, setTab] = useState("deck"); // "deck" (For you) or "saved"
  // A first visit with nothing set: ask what matters before the feed, once (guests too; a new
  // account was already asked in the welcome step). Answered or skipped, it is never asked again.
  const [first, setFirst] = useState(() => !wasAsked() && isBlank(readPrefs()));
  const [prefsOpen, setPrefsOpen] = useState(first);
  const [at, setAt] = useState(0); // which pane is on screen
  const [lastHidden, setLastHidden] = useState(null); // { id, name }, offered back with Undo
  const [burst, setBurst] = useState(null); // id of the room whose photo shows the heart pop
  const [said, setSaid] = useState(""); // what the screen reader hears after an action
  const feed = useRef(null);
  const pin = useRef(null); // the pane to hold on screen after a hide or an undo
  const drag = useRef(null); // a mouse drag in progress: where it began, and how fast it moves
  const dragged = useRef(false); // true between a drag's release and the click it would cause

  // Taking a pane out of a snapping list makes the browser re-snap, sometimes to the top. So
  // after a hide or an undo, put the feed back on the same screen before it paints, and give
  // focus back to the feed (the button that had it may be gone).
  useLayoutEffect(() => {
    const el = feed.current;
    if (pin.current == null || !el) return;
    el.scrollTop = pin.current * paneH(el);
    el.focus({ preventScroll: true });
    pin.current = null;
  });

  // measured from the chosen school, so "0.4 km" on a card means from that campus
  const near = withDistances(listings, d.prefs.school);
  // only hidden rooms leave the feed; a saved room stays, with its heart filled
  const { deck: byFacts, hidden } = deckFor(near, d.prefs, new Set(d.passed));

  // The taste neuron (lib/taste.js), trained on the hearts and hidden rooms there were when this
  // feed opened (and again when the preferences change or the student says "Forget"). Not on
  // every tap: a save would otherwise reshuffle the rooms below while the student scrolls them.
  const taste = useMemo(
    () => learnTaste(withDistances(listings, d.prefs.school), { liked: saved.ids, passed: d.passed, prefs: d.prefs, forgot: d.forgot }),
    // saved.ids and d.passed left out on purpose, see above; saved.ready brings in a student's hearts once they arrive
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [listings, d.prefs, d.forgot, saved.ready],
  );
  // the facts' match % keeps at least half the say; the neuron's share grows with each choice
  const deck = taste.say
    ? [...byFacts].sort((a, b) => blend(taste, b.h, b.m.pct / 100) - blend(taste, a.h, a.m.pct / 100))
    : byFacts;
  const savedRooms = near.filter((h) => saved.isSaved(h.id));
  const last = deck.length; // the end screen sits after the last room
  const noPrefs = JSON.stringify({ ...d.prefs, school: NO_PREFS.school }) === JSON.stringify(NO_PREFS);

  // Glide to pane i. A drag turns snapping off (it would fight the pointer); it comes back
  // once the glide ends. scrollend is new, so a timer covers browsers without it.
  function go(i) {
    const el = feed.current;
    if (!el) return;
    const to = Math.max(0, Math.min(last, i));
    const snapBack = () => el.classList.remove("is-dragging");
    if (still()) {
      el.scrollTop = to * paneH(el);
      return snapBack();
    }
    el.addEventListener("scrollend", snapBack, { once: true });
    setTimeout(snapBack, 600);
    el.scrollTo({ top: to * paneH(el), behavior: "smooth" });
  }

  // Dragging with a mouse. Touch and pens scroll the feed natively, so this is for the mouse only.
  // The feed follows the pointer; on release, a quarter of a screen or a flick moves one room,
  // anything less springs back.
  function down(e) {
    dragged.current = false;
    if (e.pointerType !== "mouse" || e.button !== 0) return;
    const top = feed.current.scrollTop;
    drag.current = { id: e.pointerId, y: e.clientY, top, lastY: e.clientY, t: e.timeStamp, v: 0, moved: false };
  }
  function move(e) {
    const g = drag.current;
    if (!g || g.id !== e.pointerId) return;
    const dy = e.clientY - g.y;
    if (!g.moved) {
      if (Math.abs(dy) < 6) return; // a press that wobbles is still a click
      g.moved = true;
      e.currentTarget.setPointerCapture(e.pointerId);
      e.currentTarget.classList.add("is-dragging");
    }
    g.v = (e.clientY - g.lastY) / Math.max(1, e.timeStamp - g.t);
    g.lastY = e.clientY;
    g.t = e.timeStamp;
    e.currentTarget.scrollTop = g.top - dy;
  }
  function up(e) {
    const g = drag.current;
    drag.current = null;
    if (!g?.moved) return;
    const h = paneH(e.currentTarget);
    const dy = e.clientY - g.y;
    const flick = e.timeStamp - g.t < 100 && Math.abs(g.v) > FLICK; // held still at the end is no flick
    const step = Math.abs(dy) > h / 4 || flick ? (dy < 0 ? 1 : -1) : 0;
    dragged.current = true;
    go(Math.round(g.top / h) + step);
  }
  // the click a drag ends with is not a press on whatever sits under the pointer
  function onClickCapture(e) {
    if (!dragged.current) return;
    dragged.current = false;
    e.preventDefault();
    e.stopPropagation();
  }

  function onScroll(e) {
    const el = e.currentTarget;
    const i = Math.round(el.scrollTop / paneH(el));
    if (i === at) return;
    setAt(i);
    setLastHidden(null); // moving on lets the Undo go
  }

  function onKey(e) {
    if (e.target.closest("input, select, textarea")) return;
    const step = STEP[e.key];
    if (!step) return;
    e.preventDefault();
    go(at + step);
  }

  function save(h) {
    setSaid(saved.isSaved(h.id) ? `Removed ${h.n} from Saved.` : `Saved ${h.n}.`);
    saved.toggle(h.id);
  }
  // the double tap only ever saves; un-saving takes the button, so a stray tap cannot undo it
  function like(h) {
    if (!saved.isSaved(h.id)) save(h);
    if (!still()) setBurst(h.id);
  }
  function hide(h) {
    pin.current = at;
    d.pass(h.id);
    setLastHidden({ id: h.id, name: h.n });
    setSaid(`Hid ${h.n}. Undo is at the bottom of the feed.`);
  }
  function undo() {
    pin.current = at;
    d.unpass(lastHidden.id); // it comes back in its old place, which is the pane on screen
    setSaid(`Back to ${lastHidden.name}.`);
    setLastHidden(null);
  }

  function showPassed() {
    d.clearPassed();
    go(0);
  }

  return (
    <section className={`dc${tab === "deck" ? " is-feed" : ""}`} aria-labelledby="dcTitle">
      <div className="dc-top">
        <h1 id="dcTitle" className="visually-hidden">
          Discover
        </h1>
        <div className="dc-tabs" role="group" aria-label="Show">
          <button type="button" aria-pressed={tab === "deck"} onClick={() => setTab("deck")}>
            For you
          </button>
          <button type="button" aria-pressed={tab === "saved"} onClick={() => setTab("saved")}>
            Saved <span>{savedRooms.length}</span>
          </button>
        </div>
        <button type="button" className="dc-prefs-btn" onClick={() => setPrefsOpen(true)}>
          <Icon name="sliders" />
          Preferences
        </button>
      </div>

      {tab === "deck" ? (
        <>
          <p className="dc-note">
            Near {d.prefs.school}
            {/* with nothing chosen, a match only means near and well rated: say so */}
            {noPrefs && (
              <>
                {" · "}matched on distance and rating.{" "}
                <button type="button" className="dc-link" onClick={() => setPrefsOpen(true)}>
                  Tell us what matters
                </button>
              </>
            )}
            {hidden > 0 && (
              <>
                {" · "}
                <button type="button" className="dc-link" onClick={() => setPrefsOpen(true)}>
                  {hidden === 1 ? "1 place" : `${hidden} places`} left out by your must-haves
                </button>
              </>
            )}
          </p>

          <div className="dc-stage">
            <div className="dc-feedwrap">
              <div
                ref={feed}
                className="dc-feed"
                role="feed"
                aria-label="Rooms that match, best first"
                aria-describedby="dcKeys"
                tabIndex={0}
                onScroll={onScroll}
                onKeyDown={onKey}
                onPointerDown={down}
                onPointerMove={move}
                onPointerUp={up}
                onPointerCancel={up}
                onClickCapture={onClickCapture}
                onDragStart={(e) => e.preventDefault()}
              >
                {deck.map(({ h, m }, i) => (
                  <Pane
                    key={h.id}
                    h={h}
                    m={m}
                    why={tasteReason(taste, h)}
                    pos={i + 1}
                    size={deck.length}
                    place={i < at ? "before" : i > at ? "after" : "on"}
                    isSaved={saved.isSaved(h.id)}
                    burst={burst === h.id}
                    onSave={() => save(h)}
                    onLike={() => like(h)}
                    onHide={() => hide(h)}
                    onBurstEnd={() => setBurst(null)}
                    onPick={(e) => {
                      // a click on a blurred room above or below brings it to the middle
                      e.preventDefault();
                      e.stopPropagation();
                      go(i);
                    }}
                  />
                ))}

                {/* the last screen: what next, so the feed never just stops */}
                <div className={`dc-pane is-end is-${at === last ? "on" : "after"}`} onClickCapture={at === last ? undefined : () => go(last)}>
                  <div className="dc-card">
                    {deck.length === 0 && d.passed.length === 0 ? (
                      <>
                        <h2>Nothing fits all of that</h2>
                        <p>Loosen a must-have, such as the distance or the budget, and more places come in.</p>
                        <button type="button" className="btn btn-blue" onClick={() => setPrefsOpen(true)}>
                          Change preferences
                        </button>
                      </>
                    ) : (
                      <>
                        <h2>{deck.length === 0 ? "You hid every match" : "That is every match"}</h2>
                        <p>
                          {savedRooms.length > 0
                            ? `${savedRooms.length === 1 ? "1 room is" : `${savedRooms.length} rooms are`} in Saved, ready to compare.`
                            : "Save a room with the heart to keep it for later."}
                        </p>
                        <div className="dc-end-acts">
                          {savedRooms.length > 0 && (
                            <button type="button" className="btn btn-blue" onClick={() => setTab("saved")}>
                              See saved rooms
                            </button>
                          )}
                          {d.passed.length > 0 && (
                            <button type="button" className="dc-link" onClick={showPassed}>
                              Show hidden places again
                            </button>
                          )}
                          {deck.length > 0 && (
                            <button type="button" className="dc-link" onClick={() => go(0)}>
                              Back to the top
                            </button>
                          )}
                        </div>
                      </>
                    )}
                  </div>
                </div>
              </div>

              {lastHidden && (
                <div className="dc-toast">
                  <span>Hid {lastHidden.name}</span>
                  <button type="button" onClick={undo}>
                    Undo
                  </button>
                </div>
              )}
            </div>
          </div>
          <p id="dcKeys" className="visually-hidden">
            Up and down arrows move between rooms.
          </p>
          <p className="visually-hidden" aria-live="polite">
            {said}
          </p>
        </>
      ) : (
        <div className="dc-saved">
          {savedRooms.length === 0 ? (
            <p className="dc-empty">No saved rooms yet. Tap the heart in For you, or on any card.</p>
          ) : (
            <ul>
              {savedRooms.map((h) => (
                <li key={h.id}>
                  <img src={h.ph?.[0]?.url ?? samplePhotoFor(h).src} alt="" />
                  <span>
                    <a href={roomHref(h)}>{h.n}</a>
                    <small>
                      {h.p != null ? `${formatPeso(h.p)} a month` : "Rate on request"}
                      {h.d != null ? ` · ${h.d.toFixed(1)} km from ${d.prefs.school}` : ""}
                    </small>
                  </span>
                  <button type="button" className="dc-link" onClick={() => saved.toggle(h.id)}>
                    Remove<span className="visually-hidden">{` ${h.n}`}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      <Prefs
        key={prefsOpen ? "open" : "shut"}
        open={prefsOpen}
        prefs={d.prefs}
        taste={{ n: taste.n, say: taste.say, ...tasteSummary(taste) }}
        onForget={() => d.forget(saved.ids)}
        first={first}
        onDone={(next) => {
          if (next) d.setPrefs(next);
          if (first) {
            markAsked();
            setFirst(false);
          }
          setPrefsOpen(false);
        }}
      />
    </section>
  );
}
