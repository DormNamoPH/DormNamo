import { useLayoutEffect, useRef, useState } from "react";
import Icon from "../Icon/Icon.jsx";
import { recommended } from "../../lib/filters.js";
import "./Strip.css";

const SPEED = 40; // px a second, at any screen width

// Every listing's name drifting right to left, like a band of customer logos. The names are
// rendered twice so the CSS loop (translateX -50%) has no seam; the copy is aria-hidden and
// inert, so keyboards and screen readers meet each place once. A name opens the details dialog.
export default function Strip({ listings, onOpen }) {
  const [paused, setPaused] = useState(false);
  const viewRef = useRef(null);
  const trackRef = useRef(null);
  const rows = [...listings].sort(recommended);

  // The animation's duration follows the width of one set, so the speed is the same everywhere.
  // Measured again once the web fonts load and after a resize.
  useLayoutEffect(() => {
    const track = trackRef.current;
    if (!track) return; // no listings, no strip
    const pace = () => {
      const w = track.firstChild.getBoundingClientRect().width;
      if (w) track.style.setProperty("--strip-dur", (w / SPEED).toFixed(1) + "s");
    };
    pace();
    document.fonts?.ready.then(pace);
    let timer;
    const onResize = () => {
      clearTimeout(timer);
      timer = setTimeout(pace, 200);
    };
    window.addEventListener("resize", onResize);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("resize", onResize);
    };
  }, [listings]);

  // Tabbing onto a name under a faded edge (or out of sight) moves the loop so the name sits in
  // the middle. Keyboard focus only: a mouse press must not move the name away from the pointer.
  function onFocus(e) {
    const name = e.target;
    const anim = trackRef.current.getAnimations?.()[0];
    if (!anim || anim.currentTime == null || !name.matches(":focus-visible")) return;
    const v = viewRef.current.getBoundingClientRect();
    const r = name.getBoundingClientRect();
    const edge = v.width * 0.14;
    if (r.left >= v.left + edge && r.right <= v.right - edge) return;
    const duration = anim.effect.getComputedTiming().duration;
    const setWidth = trackRef.current.firstChild.getBoundingClientRect().width;
    if (!duration || !setWidth) return;
    const dx = r.left + r.width / 2 - (v.left + v.width / 2);
    const t = (anim.currentTime % duration) + (dx / setWidth) * duration;
    anim.currentTime = Math.max(0, Math.min(duration - 1, t));
  }

  function nameList(copy) {
    return (
      <ul className="strip-set" aria-hidden={copy || undefined} inert={copy}>
        {rows.map((h) => (
          <li key={h.id}>
            <button className="strip-name" type="button" aria-label={`View details: ${h.n}`} onClick={(e) => onOpen(h, e.currentTarget)}>
              {h.n}
            </button>
          </li>
        ))}
      </ul>
    );
  }

  if (!listings.length) return null;

  return (
    <div className={paused ? "strip is-paused" : "strip"} role="region" aria-label="Listed on DormNamo">
      <div className="strip-view" ref={viewRef} onFocus={onFocus}>
        <div className="strip-track" ref={trackRef}>
          {nameList(false)}
          {nameList(true)}
        </div>
      </div>
      <button
        className="strip-pause"
        type="button"
        aria-label={paused ? "Play the moving names" : "Pause the moving names"}
        onClick={() => setPaused(!paused)}
      >
        <Icon name="pause" className="ic-pause" strokeWidth="2.4" strokeLinejoin={undefined} />
        <Icon name="play" className="ic-play" fill="currentColor" strokeWidth="1.6" />
      </button>
    </div>
  );
}
