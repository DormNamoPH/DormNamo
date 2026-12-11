import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import "./PinMap.css";
import { ILIGAN } from "../../data/houses.js";

// A map with one pin, on OpenStreetMap's tiles. Shows `pin` ({ lat, lng } or null); with
// `onPick`, it is also the way to place it: a click drops the pin, a drag moves it, and the
// "Pin the centre" button lets a keyboard user do the same (arrow keys pan the map).
// `start` is where an empty map opens. Loaded with React.lazy, so pages without a map never
// download Leaflet.
//
// A room page also passes `places` (nearby places as dots, each { id, name, kind, color,
// icon, location }), `chosen` (the id of the one picked), `line` (the walk to it, [[lat, lng], ...])
// and `onChoose(place)`, called when a dot is clicked.

// OpenStreetMap's tiles are free for light use and must name OpenStreetMap on the map
const TILES = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
const CREDIT = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';
const PIN_ZOOM = 17; // close enough to tell one building from the next
// the walking route's source must be named, with a link to fix the map (FOSSGIS's rules)
const ROUTE_CREDIT =
  'Routes &copy; <a href="https://routing.openstreetmap.de/">FOSSGIS</a> / OSRM &middot; <a href="https://www.openstreetmap.org/fixthemap">Fix the map</a>';
const NONE = []; // one empty list, so "no places" is the same value on every render

// The pin is drawn in CSS: Leaflet's own marker is a picture file that bundlers lose track of
const icon = L.divIcon({ className: "map-pin", html: "<span></span>", iconSize: [28, 36], iconAnchor: [14, 36] });

// six decimals is about 10 cm: more would only be noise from the mouse
const round = (n) => Math.round(n * 1e6) / 1e6;
const toPin = (latlng) => ({ lat: round(latlng.lat), lng: round(latlng.lng) });

// A nearby place: a circle in its category's colour with its icon. Colour and icon come from
// our own list (lib/nearby.js), never from the data, so they are safe in the HTML; the name
// goes in `title`, which Leaflet sets as text.
const dot = (color, icon, chosen) =>
  L.divIcon({
    className: `map-dot${chosen ? " is-chosen" : ""}`,
    html: `<span style="--c:${color}"><svg viewBox="0 0 24 24"><path d="${icon}"/></svg></span>`,
    iconSize: chosen ? [30, 30] : [22, 22],
  });

export default function PinMap({ pin, onPick, start = null, label, places = NONE, chosen = null, line = null, onChoose }) {
  const box = useRef(null);
  const map = useRef(null);
  const marker = useRef(null);
  const picking = Boolean(onPick);
  // where the map opens is decided once; later pins move the marker, not the view
  const opening = useRef({ pin, start });
  // the latest onPick, read by Leaflet's handlers, which are set up only once
  const pick = useRef(onPick);
  const choose = useRef(onChoose);
  useEffect(() => {
    pick.current = onPick;
    choose.current = onChoose;
  });
  const dots = useRef(null); // the nearby places, as one layer
  const walk = useRef(null); // the route line

  // Build the map once. Leaflet owns this <div> from here on; React only gives it the pin.
  useEffect(() => {
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const m = L.map(box.current, {
      // the wheel zooms, around the pointer. Over the map it does not scroll the page; the
      // owner chose that over Ctrl + scroll.
      scrollWheelZoom: true,
      zoomAnimation: !still,
      fadeAnimation: !still,
      markerZoomAnimation: !still,
    });
    L.tileLayer(TILES, { maxZoom: 19, attribution: CREDIT }).addTo(m);
    const { pin: at, start: near } = opening.current;
    const first = at ?? near;
    m.setView(first ? [first.lat, first.lng] : [ILIGAN.lat, ILIGAN.lng], at ? PIN_ZOOM : first ? 15 : ILIGAN.zoom);
    if (picking) m.on("click", (e) => pick.current(toPin(e.latlng)));

    // a map drawn while hidden or resized (a dialog opening, a phone turning) has grey gaps
    // until Leaflet measures its box again
    const watch = new ResizeObserver(() => m.invalidateSize());
    watch.observe(box.current);
    map.current = m;
    dots.current = L.layerGroup().addTo(m);
    return () => {
      watch.disconnect();
      m.remove();
      map.current = null;
      marker.current = null;
      dots.current = null;
      walk.current = null;
    };
    // built once per mode: the pin is followed by the effect below
  }, [picking]);

  // Keep the marker where the pin is.
  useEffect(() => {
    const m = map.current;
    if (!pin) {
      marker.current?.remove();
      marker.current = null;
      return;
    }
    // A click on the whole-city view is only right to within a block: zoom in on the pin, so
    // the owner can drag it onto the right building
    if (picking && m.getZoom() < PIN_ZOOM - 1) m.setView([pin.lat, pin.lng], PIN_ZOOM);
    if (marker.current) {
      marker.current.setLatLng([pin.lat, pin.lng]);
      return;
    }
    // zIndexOffset keeps the listing's pin above the place dots around it
    marker.current = L.marker([pin.lat, pin.lng], { icon, draggable: picking, keyboard: false, alt: "", zIndexOffset: 1000 }).addTo(m);
    if (picking) marker.current.on("dragend", (e) => pick.current(toPin(e.target.getLatLng())));
  }, [pin, picking]);

  // The nearby places. Redrawn whenever the list or the chosen one changes: at most a hundred
  // dots, so starting over is simpler than tracking each one. Not reachable by Tab on purpose:
  // the list under the map is the keyboard's way to the same places.
  useEffect(() => {
    const layer = dots.current;
    layer.clearLayers();
    for (const p of places) {
      const on = p.id === chosen;
      L.marker([p.location.lat, p.location.lng], {
        icon: dot(p.color, p.icon, on),
        title: p.name ? `${p.name}, ${p.kind}` : p.kind,
        keyboard: false,
        zIndexOffset: on ? 500 : 0,
      })
        .on("click", () => choose.current?.(p))
        .addTo(layer);
    }
  }, [places, chosen]);

  // The walk to the chosen place: drawn, and the map moves so the whole of it shows.
  useEffect(() => {
    const m = map.current;
    if (!line) return;
    walk.current = L.polyline(line, { color: "#0a47a9", weight: 5, opacity: 0.85, lineCap: "round" }).addTo(m);
    m.attributionControl.addAttribution(ROUTE_CREDIT);
    m.fitBounds(walk.current.getBounds(), { padding: [36, 36], maxZoom: PIN_ZOOM + 1 });
    return () => {
      walk.current?.remove();
      walk.current = null;
      m.attributionControl.removeAttribution(ROUTE_CREDIT);
    };
  }, [line]);

  return (
    <div className="map">
      {/* Leaflet makes this box focusable; arrow keys pan, + and - zoom */}
      <div ref={box} className={`map-box ${picking ? "map-box-pick" : ""}`} role="region" aria-label={label} />
      {picking && (
        <div className="map-tools">
          <button type="button" className="btn btn-outline" onClick={() => onPick(toPin(map.current.getCenter()))}>
            Pin the centre
          </button>
          {pin && (
            <button type="button" className="map-clear" onClick={() => onPick(null)}>
              Remove pin
            </button>
          )}
        </div>
      )}
    </div>
  );
}
