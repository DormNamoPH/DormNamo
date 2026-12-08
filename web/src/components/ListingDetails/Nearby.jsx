import { Suspense, lazy, useState } from "react";
import Icon from "../Icon/Icon.jsx";
import { fetchRoute, useNearby } from "../../hooks/useNearby.js";
import { CATEGORIES, colorOf, metres, nearestEach, placeName, walkTime } from "../../lib/nearby.js";
import "./Nearby.css";

// Leaflet is big, and only a pinned room needs it: fetched the first time one is opened
const PinMap = lazy(() => import("../PinMap/PinMap.jsx"));

// Directions to the pin in the student's own maps app. A Google Maps URL needs no key.
const directionsTo = (pin) => `https://www.google.com/maps/dir/?api=1&destination=${pin.lat},${pin.lng}`;

const STARTING = CATEGORIES.filter((c) => c.on).map((c) => c.key);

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

  const visible = nearby.places.filter((p) => shown.includes(p.category)).map((p) => ({ ...p, color: colorOf(p.category) }));
  const count = (key) => nearby.places.filter((p) => p.category === key).length;
  // only the answer for the place picked now counts; a slow answer for an earlier pick is ignored
  const walk = route && chosen && route.for === chosen.id ? route : null;

  async function choose(place) {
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

      {/* the route card: read out when it changes */}
      <div className="nb-route-live" role="status">
        {chosen && (
          <div className="nb-route">
            <span className="nb-route-dot" style={{ "--c": colorOf(chosen.category) }} aria-hidden="true" />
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

      {/* chips: the legend and the switches in one. A count of 0 cannot be switched on. */}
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
              style={{ "--c": c.color }}
              aria-pressed={on}
              disabled={nearby.ready && n === 0}
              onClick={() => toggle(c.key)}
            >
              <span className="nb-chip-dot" aria-hidden="true" />
              {c.label}
              <span className="nb-count">{nearby.more.includes(c.key) ? `${n}+` : n}</span>
            </button>
          );
        })}
      </div>

      {/* the nearest of each shown kind: the quick answer, and the keyboard's way to a route */}
      {nearby.ready && !nearby.failed && (
        <div className="nb-near">
          <p className="nb-near-h">Nearest, within 1 km in a straight line</p>
          {nearestEach(nearby.places, shown).length ? (
            <ul>
              {nearestEach(nearby.places, shown).map((p) => (
                <li key={p.id}>
                  <button type="button" className={chosen?.id === p.id ? "is-on" : ""} onClick={() => choose(p)}>
                    <span className="nb-chip-dot" style={{ "--c": colorOf(p.category) }} aria-hidden="true" />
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
    </section>
  );
}
