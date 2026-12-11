import { Suspense, lazy, useEffect, useRef, useState } from "react";
import Icon from "../Icon/Icon.jsx";
import Skeleton from "../Skeleton/Skeleton.jsx";
import { fetchRoute, useNearby } from "../../hooks/useNearby.js";
import { CATEGORIES, colorOf, iconOf, metres, nearestEach, placeName, walkTime } from "../../lib/nearby.js";
import "./Nearby.css";

// Leaflet is big, and only a pinned room needs it: fetched the first time one is opened
const PinMap = lazy(() => import("../PinMap/PinMap.jsx"));

// Directions to the pin in the student's own maps app. A Google Maps URL needs no key.
const directionsTo = (pin) => `https://www.google.com/maps/dir/?api=1&destination=${pin.lat},${pin.lng}`;

const STARTING = CATEGORIES.filter((c) => c.on).map((c) => c.key);

// A kind's colour circle with its icon, as on the map
const Kind = ({ category, className = "nb-chip-dot" }) => (
  <span className={className} style={{ "--c": colorOf(category) }} aria-hidden="true">
    <svg viewBox="0 0 24 24">
      <path d={iconOf(category)} />
    </svg>
  </span>
);

// "Location and nearby places" on a pinned room page: the map with the places around it, chips
// to show or hide each kind, the nearest of each as a list, and the walk to whichever is picked.
// Walks are along mapped streets, worked out by a router; everything else on DormNamo is a
// straight line, and the route card shows both.
export default function Nearby({ h }) {
  const nearby = useNearby(h.id, Boolean(h.pin));
  const [shown, setShown] = useState(STARTING);
  const [chosen, setChosen] = useState(null); // the place picked, or null
  // the walk to `chosen`: { for: place id, line, meters, seconds } or { for, error }
  const [route, setRoute] = useState(null);
  const [big, setBig] = useState(false); // the full map, floating over the page
  const dlg = useRef(null);

  // a native <dialog>: the browser traps focus and Escape closes it (onClose puts `big` back)
  useEffect(() => {
    if (big && !dlg.current.open) dlg.current.showModal();
  }, [big]);

  const visible = nearby.places.filter((p) => shown.includes(p.category)).map((p) => ({ ...p, color: colorOf(p.category), icon: iconOf(p.category) }));
  const count = (key) => nearby.places.filter((p) => p.category === key).length;
  // only the answer for the place picked now counts; a slow answer for an earlier pick is ignored
  const walk = route && chosen && route.for === chosen.id ? route : null;

  // picking a place, on the map or in a list, opens the full map with its walk drawn
  async function choose(place) {
    setBig(true);
    setChosen(place);
    setRoute(null);
    try {
      const data = await fetchRoute(h.id, place.id);
      setRoute({ for: place.id, ...data });
    } catch (err) {
      setRoute({ for: place.id, error: err.message });
    }
  }

  function close() {
    setChosen(null);
    setRoute(null);
  }

  function toggle(key) {
    const on = shown.includes(key);
    setShown(on ? shown.filter((k) => k !== key) : [...shown, key]);
    if (on && chosen?.category === key) close(); // its dot is gone, so its route goes too
  }

  // the route card: read out when it changes
  const routeCard = (
    <div className="nb-route-live" role="status">
      {chosen && (
        <div className="nb-route">
          <Kind category={chosen.category} className="nb-route-dot" />
          <div className="nb-route-text">
            <p className="nb-route-h">
              Route to <strong>{placeName(chosen)}</strong>
              {chosen.name && <span className="nb-kind"> {chosen.kind}</span>}
            </p>
            <p>
              {!walk
                ? "Finding a walking route…"
                : walk.error
                  ? `${walk.error} Straight line ${metres(chosen.meters)}.`
                  : (
                      <>
                        <strong>{walkTime(walk.seconds)}</strong> · {metres(walk.meters)} along mapped streets · straight
                        line {metres(chosen.meters)}
                      </>
                    )}
            </p>
            <a href={`https://www.openstreetmap.org/${chosen.id}`} target="_blank" rel="noopener">
              View on OpenStreetMap
              <span className="visually-hidden"> (opens in a new tab)</span>
            </a>
          </div>
          <button type="button" className="nb-close" onClick={close} aria-label="Close the route">
            <svg viewBox="0 0 16 16" aria-hidden="true">
              <path d="M4 4l8 8M12 4l-8 8" />
            </svg>
          </button>
        </div>
      )}
    </div>
  );

  // chips: the legend and the switches in one. A count of 0 cannot be switched on.
  const chips = (
    <div className="nb-chips" role="group" aria-label="Show on map">
      <span className="nb-chips-h" aria-hidden="true">
        Show on map:
      </span>
      {CATEGORIES.map((c) => {
        const n = count(c.key);
        const on = shown.includes(c.key) && n > 0;
        return (
          <button
            key={c.key}
            type="button"
            className={`nb-chip ${on ? "is-on" : ""}`}
            aria-pressed={on}
            disabled={nearby.ready && n === 0}
            onClick={() => toggle(c.key)}
          >
            <Kind category={c.key} />
            {c.label}
            {/* no count until the places arrive: a "0" while loading would claim there are none */}
            {nearby.ready && <span className="nb-count">{nearby.more.includes(c.key) ? `${n}+` : n}</span>}
          </button>
        );
      })}
    </div>
  );

  // every shown place, nearest first: the full map's list
  const all = [...visible].sort((a, b) => a.meters - b.meters);

  return (
    <section className="ld-sec nb">
      <div className="nb-head">
        <h3 className="ld-sec-h">Location and nearby places</h3>
        {/* the same quiet text link as Share and Save at the top of the page */}
        <a className="ld-act-link nb-go" href={h.map || directionsTo(h.pin)} target="_blank" rel="noopener">
          <Icon name="compass" />
          Get directions
          <span className="visually-hidden"> (opens in a new tab)</span>
        </a>
      </div>

      {/* the box keeps its height while Leaflet loads, so nothing below jumps */}
      <div className="nb-mapwrap">
        <Suspense fallback={<div className="ld-map-wait" />}>
          <PinMap
            pin={h.pin}
            label={`Map of ${h.n} and the places near it`}
            places={visible}
            chosen={chosen?.id ?? null}
            line={walk?.line ?? null}
            onChoose={choose}
          />
        </Suspense>
        <button type="button" className="nb-expand" onClick={() => setBig(true)}>
          <Icon name="expand" />
          Full map
        </button>
      </div>

      {!big && routeCard}

      {chips}

      {/* while the places load: the shape of the list below, so the page doesn't jump */}
      {!nearby.ready && <Skeleton rows={4} label="Loading nearby places" />}

      {/* the nearest of each shown kind: the quick answer, and the keyboard's way to a route */}
      {nearby.ready && !nearby.failed && (
        <div className="nb-near">
          <p className="nb-near-h">Nearest, within 1 km in a straight line</p>
          {nearestEach(nearby.places, shown).length ? (
            <ul>
              {nearestEach(nearby.places, shown).map((p) => (
                <li key={p.id}>
                  <button type="button" className={chosen?.id === p.id ? "is-on" : ""} onClick={() => choose(p)}>
                    <Kind category={p.category} />
                    <span className="nb-near-name">{placeName(p)}</span>
                    <span className="nb-near-m">{metres(p.meters)}</span>
                    <span className="visually-hidden">, show the walking route</span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="nb-none">{nearby.places.length ? "Switch on a kind of place above to see the nearest." : "No shops or services within 1 km are on OpenStreetMap yet."}</p>
          )}
        </div>
      )}
      {nearby.failed && <p className="nb-none">Nearby places could not be loaded. The pin is still right.</p>}

      {/* The full map. The PhotoViewer's frame (`pv`) gives the same blurred page behind. The
          map mounts only while open, so Leaflet measures the dialog's size, not a hidden box. */}
      <dialog
        ref={dlg}
        className="pv nb-dlg"
        aria-label={`Map of ${h.n} and nearby places`}
        onClose={() => setBig(false)}
        onClick={(e) => e.target === dlg.current && dlg.current.close()}
      >
        {big && (
          <div className="nb-big">
            <div className="nb-big-map">
              <Suspense fallback={<div className="ld-map-wait" />}>
                <PinMap
                  pin={h.pin}
                  label={`Map of ${h.n} and the places near it`}
                  places={visible}
                  chosen={chosen?.id ?? null}
                  line={walk?.line ?? null}
                  onChoose={choose}
                />
              </Suspense>
            </div>
            <div className="nb-big-side">
              <div className="nb-big-h">
                <h2>{h.n}</h2>
                <button type="button" className="nb-close" onClick={() => dlg.current.close()} aria-label="Close the map">
                  <svg viewBox="0 0 16 16" aria-hidden="true">
                    <path d="M4 4l8 8M12 4l-8 8" />
                  </svg>
                </button>
              </div>
              {routeCard}
              {chips}
              <p className="nb-near-h">{all.length} places within 1 km, nearest first (straight line)</p>
              <ul className="nb-all">
                {all.map((p) => (
                  <li key={p.id}>
                    <button type="button" className={chosen?.id === p.id ? "is-on" : ""} onClick={() => choose(p)}>
                      <Kind category={p.category} />
                      <span className="nb-all-t">
                        <span className="nb-near-name">{placeName(p)}</span>
                        {p.name && <small>{p.kind}</small>}
                      </span>
                      <span className="nb-near-m">{metres(p.meters)}</span>
                      <span className="visually-hidden">, show the walking route</span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </dialog>
    </section>
  );
}
