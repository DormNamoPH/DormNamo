import { useEffect, useRef } from "react";
import { recommended } from "../../lib/filters.js";
import { distanceText, formatPeso } from "../../lib/format.js";
import { samplePhotoFor } from "../../lib/photos.js";
import { roomHref } from "../../hooks/useRoute.js";
import "./Strip.css";

const SPEED = 40; // px a second when left alone, at any screen width
const DRAG_START = 6; // px a press must travel before it counts as a drag instead of a click
const EASE = 3; // how quickly a flick (or a hover stop) settles to its target speed
const MAX_FLING = 3000; // px a second: a wild flick should not spin the strip

// Every listing as a small photo card drifting right to left. The cards are rendered twice so the
// loop has no seam; the copy is aria-hidden and inert, so keyboards and screen readers meet each
// place once. It moves in JS, not a CSS animation, because a drag has to set the position directly.
export default function Strip({ listings }) {
  const viewRef = useRef(null);
  const trackRef = useRef(null);
  const posRef = useRef(0); // px the track has moved left; kept in a ref so new listings do not reset it
  const rows = [...listings].sort(recommended);

  useEffect(() => {
    const view = viewRef.current;
    const track = trackRef.current;
    if (!view || !track) return; // no listings, no strip
    // Reduced motion: CSS shows one still row that scrolls natively, so nothing to drive here.
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let setW = track.firstChild.offsetWidth; // one set's width: the loop length
    let v = SPEED; // current speed; a flick makes it fast, then it eases back
    let hover = false;
    let focused = false;
    let drag = null;
    let justDragged = false;
    let last = performance.now();
    let frame;

    // Images and web fonts arriving change the width; the observer keeps the loop length right.
    const ro = new ResizeObserver(() => (setW = track.firstChild.offsetWidth));
    ro.observe(track.firstChild);

    const wrap = (n) => (setW ? ((n % setW) + setW) % setW : 0);
    const draw = () => (track.style.transform = `translate3d(${-posRef.current}px, 0, 0)`);

    function tick(now) {
      const dt = Math.min((now - last) / 1000, 0.05); // a tab coming back must not leap ahead
      last = now;
      if (!drag) {
        const target = hover || focused ? 0 : SPEED; // ease to a stop rather than freeze
        v += (target - v) * Math.min(1, EASE * dt);
        posRef.current = wrap(posRef.current + v * dt);
        draw();
      }
      frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);

    // Dragging. A press holds the strip still; it only becomes a drag after DRAG_START px, so a
    // plain click still opens the card. The pointer is captured only then, for the same reason.
    function down(e) {
      if (e.button !== 0) return;
      drag = { id: e.pointerId, x0: e.clientX, from: posRef.current, moved: false, lastX: e.clientX, lastT: e.timeStamp, vel: 0 };
    }
    function move(e) {
      if (!drag || e.pointerId !== drag.id) return;
      const dx = e.clientX - drag.x0;
      if (!drag.moved) {
        if (Math.abs(dx) < DRAG_START) return;
        drag.moved = true;
        view.setPointerCapture(e.pointerId);
        view.classList.add("is-dragging");
      }
      const dt = (e.timeStamp - drag.lastT) / 1000;
      if (dt > 0) drag.vel = -(e.clientX - drag.lastX) / dt;
      drag.lastX = e.clientX;
      drag.lastT = e.timeStamp;
      posRef.current = wrap(drag.from - dx);
      draw();
    }
    function up(e) {
      if (!drag || e.pointerId !== drag.id) return;
      if (drag.moved) {
        // Let go while still moving: carry that speed and ease back. Held still first: no fling.
        const fresh = e.timeStamp - drag.lastT < 80;
        v = fresh ? Math.max(-MAX_FLING, Math.min(MAX_FLING, drag.vel)) : 0;
        justDragged = true;
        setTimeout(() => (justDragged = false), 0);
      }
      drag = null;
      view.classList.remove("is-dragging");
    }
    // A drag that ends over a card must not open it.
    function click(e) {
      if (justDragged) {
        e.preventDefault();
        e.stopPropagation();
      }
    }

    const enter = (e) => e.pointerType === "mouse" && (hover = true);
    const leave = (e) => e.pointerType === "mouse" && (hover = false);

    // Tabbing onto a card under a faded edge (or out of sight) slides it to the middle.
    // Keyboard focus only: a mouse press must not move the card away from the pointer.
    function focusIn(e) {
      if (!e.target.matches(":focus-visible")) return;
      focused = true;
      const vr = view.getBoundingClientRect();
      const r = e.target.getBoundingClientRect();
      const edge = vr.width * 0.14;
      if (r.left >= vr.left + edge && r.right <= vr.right - edge) return;
      posRef.current = wrap(posRef.current + (r.left + r.width / 2 - (vr.left + vr.width / 2)));
      draw();
    }
    const focusOut = (e) => (focused = view.contains(e.relatedTarget));

    const on = [
      ["pointerdown", down],
      ["pointermove", move],
      ["pointerup", up],
      ["pointercancel", up],
      ["pointerenter", enter],
      ["pointerleave", leave],
      ["focusin", focusIn],
      ["focusout", focusOut],
    ];
    on.forEach(([type, fn]) => view.addEventListener(type, fn));
    view.addEventListener("click", click, true);
    return () => {
      cancelAnimationFrame(frame);
      ro.disconnect();
      on.forEach(([type, fn]) => view.removeEventListener(type, fn));
      view.removeEventListener("click", click, true);
    };
  }, [listings]);

  function cardList(copy) {
    return (
      <ul className="strip-set" aria-hidden={copy || undefined} inert={copy}>
        {rows.map((h) => {
          const own = h.ph?.[0];
          const pic = own ? { src: own.url, width: own.width, height: own.height } : samplePhotoFor(h);
          return (
            <li key={h.id}>
              {/* draggable={false}: otherwise the browser starts its own link drag and cancels ours */}
              <a className="strip-card" href={roomHref(h)} draggable={false}>
                <span className="strip-ph">
                  {/* alt="": the card's text names the place; an example room is not of the dorm */}
                  <img src={pic.src} width={pic.width} height={pic.height} alt="" decoding="async" draggable={false} />
                  {!own && <span className="strip-tag">Example room</span>}
                </span>
                <span className="strip-name">{h.n}</span>
                {/* never invent rent */}
                <span className="strip-meta">{h.p != null ? `${formatPeso(h.p)}/month` : "Rate on request"}</span>
                <span className="strip-meta">{distanceText(h)}</span>
              </a>
            </li>
          );
        })}
      </ul>
    );
  }

  if (!listings.length) return null;

  return (
    <div className="strip" role="region" aria-label="Listed on DormNamo">
      <div className="strip-view" ref={viewRef}>
        <div className="strip-track" ref={trackRef}>
          {cardList(false)}
          {cardList(true)}
        </div>
      </div>
    </div>
  );
}
