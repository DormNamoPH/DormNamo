import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
// Global styles first, so each component's own CSS (imported in its .jsx file) can build on them.
import "./styles/tokens.css";
import "./styles/fonts.css";
import "./styles/base.css";
import "./styles/dialog.css";
import App from "./App.jsx";

// A reload of the home page starts at the top, at the hero. Without this, the "#rooms" the Rooms
// link leaves in the address makes a reload jump down to the listings, and without that anchor
// the browser would put back the old scroll position. Only a reload, and only the home page
// (no hash, "#/", or a section anchor like "#rooms"): other pages reset their own scroll, and
// scroll restoration goes back to "auto" once the page has loaded, so the back button still
// returns the reader to where they were in the grid.
const nav = performance.getEntriesByType?.("navigation")[0];
const onHome = !location.hash.startsWith("#/") || location.hash === "#/";
if (nav?.type === "reload" && onHome) {
  if (location.hash && location.hash !== "#/") history.replaceState(null, "", location.pathname + location.search);
  history.scrollRestoration = "manual";
  // Chrome restores the old position a little after "load", so "auto" comes back only after that,
  // on the next tick; set during "load" itself, the browser would still scroll back down.
  addEventListener(
    "load",
    () => {
      scrollTo({ top: 0, behavior: "instant" });
      setTimeout(() => (history.scrollRestoration = "auto"), 0);
    },
    { once: true },
  );
}

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
