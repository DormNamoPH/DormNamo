import { useEffect, useRef, useState } from "react";
import Icon from "../Icon/Icon.jsx";
import "./PhotoViewer.css";

// How far a click zooms, and how far the wheel may go.
const STEP = 2.5;
const MAX = 4;

// What a photo is, in a line under it. The picture should never have to be guessed at.
function caption(shot, h) {
  if (shot.credit) return `Area photo, not this dorm`;
  if (shot.sample) return "Example of a student room, not this dorm";
  return shot.caption || `Photo from the owner of ${h.n}`;
}

// Every photo of one listing, one at a time, floating over the page with the page blurred
// behind it. A native <dialog>, so the browser traps focus inside and Escape closes it.
// The controls sit beside the picture: back on the left, forward on the right, close above.
export default function PhotoViewer({ listing: h, shots, start, onClose }) {
  const ref = useRef(null);
  const img = useRef(null);
  const drag = useRef(null); // where a drag started, and how far it has gone
  const dragged = useRef(0); // how far the last one went, read by the click that follows
  const [at, setAt] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const open = start != null;

  useEffect(() => {
    if (open && !ref.current.open) {
      setAt(start);
      reset();
      ref.current.showModal();
    }
  }, [open, start]);

  function reset() {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }

  // A zoomed photo may only be pushed until its own edge reaches the frame's edge, so there
  // is never empty space beside it.
  function clamp(p, z) {
    const el = img.current;
    if (!el) return { x: 0, y: 0 };
    const frame = el.parentElement.getBoundingClientRect();
    const over = (size, box) => Math.max(0, (size * z - box) / 2);
    const mx = over(el.offsetWidth, frame.width);
    const my = over(el.offsetHeight, frame.height);
    return { x: Math.min(mx, Math.max(-mx, p.x)), y: Math.min(my, Math.max(-my, p.y)) };
  }

  // Zoom towards a point, so the part you aimed at is the part you get. Without this the
  // picture grows from its middle and you have to drag back to what you were looking at.
  function zoomAt(next, clientX, clientY) {
    const z = Math.min(MAX, Math.max(1, next));
    if (z === 1) return reset();
    const el = img.current;
    const box = el.getBoundingClientRect();
    const dx = clientX == null ? 0 : clientX - (box.left + box.width / 2);
    const dy = clientY == null ? 0 : clientY - (box.top + box.height / 2);
    const k = z / zoom;
    setZoom(z);
    setPan(clamp({ x: (pan.x - dx) * k + dx, y: (pan.y - dy) * k + dy }, z));
  }

  // changing photo starts fresh: a zoom kept from the last one lands you somewhere random
  const step = (by) => {
    reset();
    setAt((n) => (n + by + shots.length) % shots.length);
  };

  function onKey(e) {
    if (e.key === "ArrowRight") step(1);
    if (e.key === "ArrowLeft") step(-1);
    if (e.key === "+" || e.key === "=") zoomAt(zoom * 1.5);
    if (e.key === "-" || e.key === "_") zoomAt(zoom / 1.5);
    if (e.key === "0") reset();
  }

  // drag to move a zoomed photo around
  function onDown(e) {
    if (zoom === 1) return;
    dragged.current = 0;
    drag.current = { x: e.clientX, y: e.clientY, from: pan, moved: 0 };
    e.currentTarget.setPointerCapture(e.pointerId);
  }
  function onMove(e) {
    const d = drag.current;
    if (!d) return;
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    d.moved = Math.max(d.moved, Math.abs(dx) + Math.abs(dy));
    setPan(clamp({ x: d.from.x + dx, y: d.from.y + dy }, zoom));
  }
  function onUp() {
    // the click fires after the drag ends, so the distance has to outlive the drag itself
    dragged.current = drag.current?.moved || 0;
    drag.current = null;
  }

  // a click zooms in where you clicked, and a click while zoomed goes back out. A drag that
  // ends on the picture is not a click, so moving around does not throw the zoom away.
  function onPhotoClick(e) {
    if (dragged.current > 4) return;
    zoomAt(zoom > 1 ? 1 : STEP, e.clientX, e.clientY);
  }

  if (!open) return null;
  const now = shots[Math.min(at, shots.length - 1)];
  const many = shots.length > 1;
  const big = zoom > 1;
  // one size for the whole set: the biggest photo in it
  const stage = {
    w: Math.max(...shots.map((s) => s.width || 0), 320),
    h: Math.max(...shots.map((s) => s.height || 0), 240),
  };

  return (
    <dialog
      className="pv"
      ref={ref}
      aria-label={`Photos of ${h.n}`}
      onClose={onClose}
      onKeyDown={onKey}
      onClick={(e) => e.target === ref.current && ref.current.close()}
    >
      {/* the panel; a click outside it, on the blurred page, closes the viewer */}
      <div className="pv-panel">
        {many && (
          <button className="pv-arr pv-prev" type="button" aria-label="Previous photo" onClick={() => step(-1)}>
            <Icon name="chevron" />
          </button>
        )}

        <figure className="pv-fig">
          {/* a fixed stage: photos differ in size, and a panel that resized with each one
              threw the arrows and the caption around under the pointer. It is cut to the
              largest photo of this listing, so a small set gets no empty white border. */}
          <div
            className={`pv-stage${big ? " pv-big" : ""}`}
            style={{ "--pv-w": `${stage.w}px`, "--pv-h": `${stage.h}px`, "--pv-r": stage.w / stage.h }}
            onPointerDown={onDown}
            onPointerMove={onMove}
            onPointerUp={onUp}
            onPointerCancel={onUp}
            onClick={onPhotoClick}
            onWheel={(e) => zoomAt(zoom * (e.deltaY < 0 ? 1.18 : 1 / 1.18), e.clientX, e.clientY)}
          >
            <img
              ref={img}
              src={now.src}
              width={now.width}
              height={now.height}
              alt={now.alt}
              draggable="false"
              style={{ transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})` }}
            />
          </div>
          <figcaption className="pv-cap">
            <span className="pv-what">
              {now.credit ? (
                <>
                  {`${caption(now, h)} · Photo: `}
                  <a href={now.credit.page} target="_blank" rel="noopener">
                    {now.credit.credit}
                    <span className="visually-hidden"> on Wikimedia Commons (opens in a new tab)</span>
                  </a>
                  {`, ${now.credit.license}`}
                </>
              ) : (
                caption(now, h)
              )}
            </span>
            <span className="pv-tools">
              {/* the picture itself zooms on a click; this button is the way in from the
                  keyboard, and it says the feature is there at all */}
              <button
                className="pv-zoom"
                type="button"
                aria-pressed={big}
                aria-label={big ? "Zoom out" : "Zoom in"}
                onClick={() => zoomAt(big ? 1 : STEP)}
              >
                <Icon name={big ? "zoomOut" : "zoomIn"} />
              </button>
              {many && <span className="pv-count">{`${at + 1} / ${shots.length}`}</span>}
            </span>
          </figcaption>
        </figure>

        {many && (
          <button className="pv-arr pv-next" type="button" aria-label="Next photo" onClick={() => step(1)}>
            <Icon name="chevron" />
          </button>
        )}

        <button className="pv-x" type="button" aria-label="Close photos" onClick={() => ref.current.close()}>
          <Icon name="close" />
        </button>
      </div>
    </dialog>
  );
}
