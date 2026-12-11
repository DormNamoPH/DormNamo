import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import "../PinMap/PinMap.css";
import "./RoomsMap.css";
import { ILIGAN, SCHOOL_PINS } from "../../data/houses.js";
import { distanceText, formatPeso } from "../../lib/format.js";
import { roomHref } from "../../hooks/useRoute.js";

// The home page's map: every place in the current results that has a pin, as a price chip,
// and the schools they are measured from. Loaded with React.lazy by Rooms, so the home page
// downloads Leaflet only when someone opens the map.

const TILES = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
const CREDIT = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';
const FIT_MAX = 16; // one pin alone: close enough to see the streets, not one building

// A chip with the rent. Only numbers we format ourselves go into its HTML; a place with no
// published rent says "Ask", never a guess. The place's name goes in `title`, set as text.
const chip = (h) =>
  L.divIcon({
    className: "rm-chip",
    html: `<span>${h.p == null ? "Ask" : formatPeso(h.p)}</span>`,
    iconSize: null, // sized by its text, in CSS
    popupAnchor: [0, -34], // the card opens above the chip, not over it
  });
const schoolIcon = L.divIcon({ className: "rm-school", html: "<span></span>", iconSize: [18, 18] });

// The card that opens on a chip, built from text nodes: listing names come from owners and
// outside sources, so they never go in as HTML.
function card(h) {
  const box = document.createElement("div");
  box.className = "rm-card";
  const name = box.appendChild(document.createElement("b"));
  name.textContent = h.n;
  const price = box.appendChild(document.createElement("span"));
  price.textContent = h.p == null ? "Rate on request" : `${formatPeso(h.p)} a month`;
  const far = box.appendChild(document.createElement("small"));
  far.textContent = `${distanceText(h)} (straight line)`;
  const go = box.appendChild(document.createElement("a"));
  go.href = roomHref({ id: h.id, n: h.n });
  go.textContent = "View room";
  return box;
}

export default function RoomsMap({ listings }) {
  const box = useRef(null);
  const map = useRef(null);
  const layer = useRef(null);

  // Build the map once; Leaflet owns this <div> from here on.
  useEffect(() => {
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const m = L.map(box.current, {
      scrollWheelZoom: true,
      zoomAnimation: !still,
      fadeAnimation: !still,
      markerZoomAnimation: !still,
    }).setView([ILIGAN.lat, ILIGAN.lng], ILIGAN.zoom);
    L.tileLayer(TILES, { maxZoom: 19, attribution: CREDIT }).addTo(m);
    const watch = new ResizeObserver(() => m.invalidateSize());
    watch.observe(box.current);
    map.current = m;
    layer.current = L.layerGroup().addTo(m);
    return () => {
      watch.disconnect();
      m.remove();
      map.current = null;
      layer.current = null;
    };
  }, []);

  // The pins, redrawn whenever the results change (a filter, a sort), and the view fitted to them.
  useEffect(() => {
    const m = map.current;
    const group = layer.current;
    group.clearLayers();
    const pinned = listings.filter((h) => h.pin);
    const points = [];

    // the schools these places are measured from (`s` is the chosen school when Near is set)
    for (const name of new Set(pinned.map((h) => h.s))) {
      const at = SCHOOL_PINS[name];
      if (!at) continue;
      L.marker([at.lat, at.lng], { icon: schoolIcon, title: name, keyboard: false, zIndexOffset: -100 }).addTo(group);
      points.push([at.lat, at.lng]);
    }
    // Tab reaches each chip and Enter opens its card (Leaflet's keyboard support)
    for (const h of pinned) {
      L.marker([h.pin.lat, h.pin.lng], { icon: chip(h), title: h.n, alt: h.n, riseOnHover: true })
        .bindPopup(() => card(h), { closeButton: true, autoPanPadding: [24, 24] })
        .addTo(group);
      points.push([h.pin.lat, h.pin.lng]);
    }

    if (pinned.length) m.fitBounds(points, { padding: [48, 48], maxZoom: FIT_MAX });
    else m.setView([ILIGAN.lat, ILIGAN.lng], ILIGAN.zoom);
  }, [listings]);

  return <div ref={box} className="map-box rm-box" role="region" aria-label="Map of the places found" />;
}
