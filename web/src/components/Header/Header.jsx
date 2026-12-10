import { useEffect, useRef, useState } from "react";
import Icon from "../Icon/Icon.jsx";
import Avatar from "../Avatar/Avatar.jsx";
import "./Header.css";

const ROLE_NAME = { student: "Student", owner: "Landowner", admin: "Admin" };

// `auth` comes from useAuth (who is signed in); `onAuth("signin" | "signup")` opens the login dialog,
// `onReview()` opens the admin's queue, `onProfile()` the Edit profile dialog. `route` says which tab is the current page.
export default function Header({ auth, route, onAuth, onReview, onProfile }) {
  const onLandowners = route.name === "landowners";
  const onMessages = route.name === "messages";
  const onDiscover = route.name === "discover";
  const onRooms = !onLandowners && !onMessages && !onDiscover;
  const { user, ready } = auth;
  // only landowners can add a place, so only they see "My listings"
  const canList = user?.role === "owner" || user?.role === "admin";
  const canReview = user?.role === "admin";
  const [menuOpen, setMenuOpen] = useState(false);
  const buttonRef = useRef(null);
  const menuRef = useRef(null);

  // The menu is a disclosure: Escape closes it and gives focus back, a click outside closes it.
  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e) => {
      if (e.key !== "Escape") return;
      setMenuOpen(false);
      buttonRef.current.focus();
    };
    const onClick = (e) => {
      if (!menuRef.current.contains(e.target) && !buttonRef.current.contains(e.target)) setMenuOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("click", onClick);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("click", onClick);
    };
  }, [menuOpen]);

  // a menu button closes the menu, then does its job; `refocus` keeps focus on the menu button
  function pick(action, refocus = false) {
    setMenuOpen(false);
    if (refocus) buttonRef.current.focus();
    action();
  }

  return (
    <header className="site-header">
      <div className="wrap nav">
        <a className="logo" href="#top" aria-label="DormNamo home">
          {/* an arched double door that swings open on hover */}
          <svg className="dn-mark" viewBox="0 0 28 32" aria-hidden="true">
            <path className="dn-in" d="M3 28.4V14a11 11 0 0 1 22 0v14.4a1.6 1.6 0 0 1-1.6 1.6H4.6A1.6 1.6 0 0 1 3 28.4z" />
            <g className="dn-leaf dn-l">
              <path className="dn-arch" d="M3 28.4V14A11 11 0 0 1 13.2 3.03V30H4.6A1.6 1.6 0 0 1 3 28.4z" />
              <circle className="dn-knob" cx="10.9" cy="18.6" r="1.45" />
            </g>
            <g className="dn-leaf dn-r">
              <path className="dn-arch" d="M14.8 3.03A11 11 0 0 1 25 14v14.4a1.6 1.6 0 0 1-1.6 1.6H14.8z" />
              <circle className="dn-knob" cx="17.1" cy="18.6" r="1.45" />
            </g>
          </svg>
          <span className="dn-word">DormNamo</span>
        </a>

        <nav className="tabs" aria-label="Main">
          <a className="tab" href="#rooms" aria-current={onRooms ? "page" : undefined}>
            <Icon name="home" className="ti" />
            <span className="tl">Rooms</span>
          </a>
          <a className="tab" href="#/discover" aria-current={onDiscover ? "page" : undefined}>
            <Icon name="compass" className="ti" />
            <span className="tl">Discover</span>
          </a>
          <a className="tab" href="#/landowners" aria-current={onLandowners ? "page" : undefined}>
            <Icon name="people" className="ti" />
            <span className="tl">Landowners</span>
          </a>
          <a className="tab" href="#/messages" aria-current={onMessages ? "page" : undefined}>
            <Icon name="message" className="ti" />
            <span className="tl">Messages</span>
          </a>
        </nav>

        <div className="nav-r">
          <a className="owner-link" href="#/landowners">
            List your place
          </a>
          <button
            ref={buttonRef}
            id="menuBtn"
            className="menu-btn"
            type="button"
            aria-expanded={menuOpen}
            aria-controls="menu"
            aria-label={user ? `Menu, signed in as ${user.name}` : "Menu"}
            onClick={() => setMenuOpen(!menuOpen)}
          >
            <Icon name="menu" />
            {/* the avatar: your picture or first letter once signed in, a person outline for guests */}
            {user ? (
              <Avatar name={user.name} image={user.image} size="sm" />
            ) : (
              <span className="avatar is-guest" aria-hidden="true">
                <Icon name="user" />
              </span>
            )}
          </button>
          {/* a click on any link closes the menu */}
          <nav ref={menuRef} className="menu" id="menu" aria-label="Site" hidden={!menuOpen} onClick={(e) => e.target.closest("a") && setMenuOpen(false)}>
            {/* who you are: a name and email once signed in, "Guest" before */}
            <div className="menu-who">
              <strong>{user ? user.name : "Guest"}</strong>
              <small>{user ? `${ROLE_NAME[user.role] ?? "Member"} · ${user.email}` : "Saved rooms stay on this device"}</small>
            </div>
            <ul>
              {ready && !user && (
                <>
                  <li>
                    <button type="button" onClick={() => pick(() => onAuth("signin"))}>
                      <Icon name="signin" />
                      Sign in
                    </button>
                  </li>
                  <li>
                    <button type="button" onClick={() => pick(() => onAuth("signup"))}>
                      <Icon name="user" />
                      Create account
                    </button>
                  </li>
                  <li className="menu-gap" aria-hidden="true" />
                </>
              )}
              <li className="menu-sm">
                <a href="#/landowners">
                  <Icon name="people" />
                  List your place
                </a>
              </li>
              {/* the same four places as the tab bar, which a phone hides */}
              <li>
                <a href="#rooms" aria-current={onRooms ? "page" : undefined}>
                  <Icon name="home" />
                  Rooms
                </a>
              </li>
              <li>
                <a href="#/discover" aria-current={onDiscover ? "page" : undefined}>
                  <Icon name="compass" />
                  Discover
                </a>
              </li>
              <li>
                <a href="#/landowners" aria-current={onLandowners ? "page" : undefined}>
                  <Icon name="people" />
                  Landowners
                </a>
              </li>
              <li>
                <a href="#/messages" aria-current={onMessages ? "page" : undefined}>
                  <Icon name="message" />
                  Messages
                </a>
              </li>
              <li>
                <a href="#footer">
                  <Icon name="info" />
                  About
                </a>
              </li>
              {canList && (
                <li>
                  <a href="#/landowners">
                    <Icon name="key" />
                    My listings
                  </a>
                </li>
              )}
              {canReview && (
                <li>
                  <button type="button" onClick={() => pick(onReview)}>
                    <Icon name="check" />
                    Review and reports
                  </button>
                </li>
              )}
              {user && (
                <>
                  <li className="menu-gap" aria-hidden="true" />
                  {user.setUp && (
                    <li>
                      <button type="button" onClick={() => pick(onProfile)}>
                        <Icon name="user" />
                        Edit profile
                      </button>
                    </li>
                  )}
                  <li>
                    <button type="button" onClick={() => pick(auth.signOut, true)}>
                      <Icon name="signout" />
                      Log out
                    </button>
                  </li>
                </>
              )}
            </ul>
          </nav>
        </div>
      </div>
    </header>
  );
}
