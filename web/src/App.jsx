import { useLayoutEffect, useRef, useState } from "react";
import Header from "./components/Header/Header.jsx";
import Hero from "./components/Hero/Hero.jsx";
import Strip from "./components/Strip/Strip.jsx";
import Rooms from "./components/Rooms/Rooms.jsx";
import RoomPage from "./components/RoomPage/RoomPage.jsx";
import AuthDialog from "./components/AuthDialog/AuthDialog.jsx";
import MyListings from "./components/MyListings/MyListings.jsx";
import Review from "./components/Review/Review.jsx";
import OwnerBand from "./components/OwnerBand/OwnerBand.jsx";
import Footer from "./components/Footer/Footer.jsx";
import Messages from "./components/Messages/Messages.jsx";
import Privacy from "./components/Privacy/Privacy.jsx";
import Terms from "./components/Terms/Terms.jsx";
import Discover from "./components/Discover/Discover.jsx";
import Setup from "./components/Setup/Setup.jsx";
import ProfileDialog from "./components/ProfileDialog/ProfileDialog.jsx";
import Namo from "./components/Namo/Namo.jsx";
import { useListings } from "./hooks/useListings.js";
import { useSaved } from "./hooks/useSaved.js";
import { useAuth } from "./hooks/useAuth.js";
import { useMyListings } from "./hooks/useMyListings.js";
import { useReview } from "./hooks/useReview.js";
import { useChat, useThreads } from "./hooks/useInbox.js";
import { useReports } from "./hooks/useReports.js";
import { go, useRoute } from "./hooks/useRoute.js";
import { NO_FILTERS, distanceTop, priceCap, priceTop, roomTypes } from "./lib/filters.js";
import { SCHOOLS } from "./data/houses.js";
import { withDistances } from "./lib/distance.js";
import { AUTH_RETURN_ERROR } from "./lib/authReturn.js";

// Every listing today is near MSU-IIT, so the hero's Where starts there.
const START_SEARCH = { near: "MSU-IIT", budget: "", type: "" };
const TYPING_DELAY = 150; // ms to wait after the last key before filtering

// The whole page. App keeps the state that more than one part of the page needs:
// the filters (the hero writes them, Rooms reads and edits them) and the open dialog.
export default function App() {
  const { listings: raw, ready, reload } = useListings();
  // each place measured from its own school, from its pin where it has one (lib/distance.js)
  const listings = withDistances(raw, "");
  const route = useRoute();
  const auth = useAuth();
  // a student's hearts are counted on the server, so a save fetches the listings' counts again
  const saved = useSaved(auth.user, reload);
  // "signin", "signup" or null (login dialog closed). Opens on Sign in when Google sent us back with an error.
  const [authMode, setAuthMode] = useState(AUTH_RETURN_ERROR ? "signin" : null);
  const [authRole, setAuthRole] = useState("student"); // the role Create account starts on
  // Open the login dialog. Landowner buttons pass "owner" so sign-up starts on "List my place".
  function openAuth(mode, role = "student") {
    setAuthRole(role);
    setAuthMode(mode);
  }
  const mine = useMyListings(auth.user);
  const review = useReview(auth.user);
  // Messages only checks the server while its page is open
  const onMessages = route.name === "messages";
  const threads = useThreads(auth.user, onMessages);
  const chat = useChat(onMessages ? route.id : null, auth.user);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false); // Edit profile, from the header menu
  // A new account answers the welcome step before anything else (components/Setup).
  const settingUp = !!auth.user && !auth.user.setUp;
  const reports = useReports(auth.user, reviewOpen); // fetched fresh each time the admin opens the desk
  const [filters, setFilters] = useState(NO_FILTERS);
  const [search, setSearch] = useState(START_SEARCH); // the hero's three menus, applied on Search
  const [searchText, setSearchText] = useState(""); // what is in the Rooms search box right now
  const typingTimer = useRef(null);
  const roomsTitle = useRef(null);

  // Arriving at the home page by a link: the logo starts at the top, "Rooms" (#rooms) at the list.
  // Without this the home page kept the last page's scroll, so "Back to all rooms" from the
  // bottom of a room page landed near the end of the home page. Back and forward (route.fresh is
  // false) return to the spot the home page was left at, saved by useRoute (see keepHomeScroll).
  // Before paint, as with every scroll reset here, so the old position never shows for a frame.
  useLayoutEffect(() => {
    if (route.name !== "home") return;
    if (!route.fresh) {
      if (route.y != null) scrollTo({ top: route.y, behavior: "instant" });
      return;
    }
    const section = roomsTitle.current?.closest("section");
    // instant: the page's smooth scrolling would otherwise slide through the whole home page
    if (location.hash === "#rooms" && section) section.scrollIntoView({ block: "start", behavior: "instant" });
    else scrollTo({ top: 0, behavior: "instant" });
  }, [route]);

  const top = priceTop(listings);
  // the Rooms grid measures every place from the school chosen under Near
  const near = withDistances(raw, filters.near);
  const distTop = distanceTop(near); // the Distance slider's "Any" stop
  const types = roomTypes(listings);
  // the areas already on the site, offered as suggestions in the listing form
  const areas = [...new Set(listings.map((h) => h.a).filter(Boolean))].sort();
  const isOwner = auth.user?.role === "owner" || auth.user?.role === "admin";

  // The landowner band does whatever suits the reader: sign up, or open their listings.
  const ownerLabel = isOwner ? "My listings" : auth.user ? "Create a landowner account" : "List your place free";
  function ownerAction() {
    if (isOwner) go("#/landowners");
    else openAuth("signup", "owner"); // a student account cannot list, so it signs up as a landowner
  }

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

  // The page in the middle changes with the route; the header and the footer are on every page,
  // and the landowner band on every page but the Landowners one, which it would only repeat.
  const room = route.name === "room" ? listings.find((l) => l.id === route.id) : null;

  return (
    <>
      <Header
        auth={auth}
        route={route}
        onAuth={openAuth}
        onReview={() => setReviewOpen(true)}
        onProfile={() => setProfileOpen(true)}
      />
      <main id="top">
        {/* the legal pages open even mid-setup: signing in agreed to them, so they must be readable */}
        {route.name === "privacy" ? (
          <Privacy />
        ) : route.name === "terms" ? (
          <Terms />
        ) : settingUp ? (
          <Setup auth={auth} />
        ) : route.name === "discover" ? (
          <Discover listings={raw} saved={saved} />
        ) : onMessages ? (
          <Messages user={auth.user} threadId={route.id} onAuth={openAuth} threads={threads} chat={chat} />
        ) : route.name === "landowners" ? (
          <MyListings
            user={auth.user}
            isOwner={isOwner}
            onAuth={openAuth}
            mine={mine}
            view={route.view}
            editId={route.id}
            types={types}
            schools={SCHOOLS}
            areas={areas}
            onChanged={reload}
          />
        ) : route.name === "room" ? (
          <RoomPage
            listing={room}
            ready={ready}
            saved={room ? saved.isSaved(room.id) : false}
            onToggleSave={() => saved.toggle(room.id)}
            user={auth.user}
            isMine={room ? mine.rows.some((r) => r.id === room.id) : false}
            onAuth={openAuth}
          />
        ) : (
          <>
            <Hero search={search} onSearchChange={setSearch} onSubmit={runSearch} roomTypes={types}>
              <Strip listings={listings} />
            </Hero>
            <Rooms
              listings={near}
              filters={filters}
              onFilter={updateFilters}
              searchText={searchText}
              onSearchText={typeSearch}
              onReset={resetAll}
              saved={saved}
              roomTypes={types}
              top={top}
              distTop={distTop}
              titleRef={roomsTitle}
            />
          </>
        )}
        {/* the home page only; hidden, not removed, elsewhere so the conversation survives a visit to a room */}
        <Namo listings={raw} liked={saved.ids} name={auth.user?.name?.split(" ")[0] ?? ""} hidden={settingUp || route.name !== "home"} />
        <AuthDialog
          mode={authMode}
          startRole={authRole}
          auth={auth}
          onClose={() => {
            setAuthMode(null);
            document.getElementById("menuBtn")?.focus(); // back to where the dialog was opened from
          }}
        />
        <ProfileDialog
          open={profileOpen}
          auth={auth}
          onClose={() => {
            setProfileOpen(false);
            document.getElementById("menuBtn")?.focus();
          }}
        />
        <Review
          open={reviewOpen}
          onClose={() => {
            setReviewOpen(false);
            document.getElementById("menuBtn")?.focus();
          }}
          review={review}
          reports={reports}
          onPublished={reload}
        />
        {!settingUp && route.name !== "landowners" && route.name !== "privacy" && route.name !== "terms" && route.name !== "discover" && !onMessages && <OwnerBand onList={ownerAction} label={ownerLabel} isOwner={isOwner} />}
      </main>
      <Footer />
    </>
  );
}
