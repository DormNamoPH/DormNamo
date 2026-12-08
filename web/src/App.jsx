import { useRef, useState } from "react";
import Header from "./components/Header/Header.jsx";
import Hero from "./components/Hero/Hero.jsx";
import Strip from "./components/Strip/Strip.jsx";
import Rooms from "./components/Rooms/Rooms.jsx";
import DetailsDialog from "./components/DetailsDialog/DetailsDialog.jsx";
import AuthDialog from "./components/AuthDialog/AuthDialog.jsx";
import OwnerBand from "./components/OwnerBand/OwnerBand.jsx";
import Footer from "./components/Footer/Footer.jsx";
import { useListings } from "./hooks/useListings.js";
import { useSaved } from "./hooks/useSaved.js";
import { useAuth } from "./hooks/useAuth.js";
import { NO_FILTERS, priceCap, priceTop, roomTypes } from "./lib/filters.js";

// Every listing today is near MSU-IIT, so the hero's Where starts there.
const START_SEARCH = { near: "MSU-IIT", budget: "", type: "" };
const TYPING_DELAY = 150; // ms to wait after the last key before filtering

// The whole page. App keeps the state that more than one part of the page needs:
// the filters (the hero writes them, Rooms reads and edits them) and the open dialog.
export default function App() {
  const listings = useListings();
  const saved = useSaved();
  const auth = useAuth();
  const [authMode, setAuthMode] = useState(null); // "signin", "signup" or null (login dialog closed)
  const [filters, setFilters] = useState(NO_FILTERS);
  const [search, setSearch] = useState(START_SEARCH); // the hero's three menus, applied on Search
  const [searchText, setSearchText] = useState(""); // what is in the Rooms search box right now
  const [details, setDetails] = useState(null); // { listing, opener } while the dialog is open
  const typingTimer = useRef(null);
  const roomsTitle = useRef(null);

  const top = priceTop(listings);
  const types = roomTypes(listings);

  // change some filters, keep the rest
  const updateFilters = (change) => setFilters((f) => ({ ...f, ...change }));

  // The search box shows each key at once but filters only once typing pauses.
  function typeSearch(text) {
    setSearchText(text);
    clearTimeout(typingTimer.current);
    typingTimer.current = setTimeout(() => updateFilters({ q: text.trim() }), TYPING_DELAY);
  }

  // Search in the hero: copy Where, Budget and Room type into the filters, then go to Rooms.
  function runSearch() {
    updateFilters({
      near: search.near,
      max: priceCap(search.budget, top),
      types: search.type ? [search.type] : [],
    });
    roomsTitle.current.closest("section").scrollIntoView({ block: "start" });
    roomsTitle.current.focus({ preventScroll: true });
  }

  // "Show all rooms": clears the panel, the search box and the hero search
  function resetAll() {
    clearTimeout(typingTimer.current);
    setFilters((f) => ({ ...NO_FILTERS, sort: f.sort }));
    setSearchText("");
    setSearch(START_SEARCH);
  }

  const openDetails = (listing, opener) => setDetails({ listing, opener });

  return (
    <>
      <Header auth={auth} onAuth={setAuthMode} />
      <main id="top">
        <Hero search={search} onSearchChange={setSearch} onSubmit={runSearch} roomTypes={types}>
          <Strip listings={listings} onOpen={openDetails} />
        </Hero>
        <Rooms
          listings={listings}
          filters={filters}
          onFilter={updateFilters}
          searchText={searchText}
          onSearchText={typeSearch}
          onReset={resetAll}
          saved={saved}
          onOpen={openDetails}
          roomTypes={types}
          top={top}
          titleRef={roomsTitle}
        />
        <DetailsDialog listing={details?.listing} opener={details?.opener} onClose={() => setDetails(null)} />
        <AuthDialog
          mode={authMode}
          onMode={setAuthMode}
          auth={auth}
          onClose={() => {
            setAuthMode(null);
            document.getElementById("menuBtn")?.focus(); // back to where the dialog was opened from
          }}
        />
        <OwnerBand />
      </main>
      <Footer />
    </>
  );
}
