import { useEffect, useRef, useState } from "react";
import Icon from "../Icon/Icon.jsx";
import "./Header.css";

// Discover and Messages have no page yet, so they are buttons that do nothing (aria-disabled),
// not dead links.
function SoonTab({ icon, label }) {
  return (
    <button className="tab" type="button" aria-disabled="true" title={`${label}: coming soon`}>
      <Icon name={icon} className="ti" />
      <span className="tl">{label}</span>
      <span className="visually-hidden"> (coming soon)</span>
    </button>
  );
}

export default function Header() {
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
          <a className="tab" href="#rooms" aria-current="page">
            <Icon name="home" className="ti" />
            <span className="tl">Rooms</span>
          </a>
          <SoonTab icon="compass" label="Discover" />
          <a className="tab" href="#owners">
            <Icon name="people" className="ti" />
            <span className="tl">Landowners</span>
          </a>
          <SoonTab icon="message" label="Messages" />
        </nav>

        <div className="nav-r">
          <a className="owner-link" href="#owners">
            List your place
          </a>
          <button
            ref={buttonRef}
            className="menu-btn"
            type="button"
            aria-expanded={menuOpen}
            aria-controls="menu"
            aria-label="Menu"
            onClick={() => setMenuOpen(!menuOpen)}
          >
            <Icon name="menu" />
          </button>
          {/* a click on any link closes the menu */}
          <nav ref={menuRef} className="menu" id="menu" aria-label="Site" hidden={!menuOpen} onClick={(e) => e.target.closest("a") && setMenuOpen(false)}>
            <ul>
              <li className="menu-sm">
                <a href="#owners">List your place</a>
              </li>
              <li>
                <a href="#rooms">Rooms</a>
              </li>
              <li>
                <a href="#owners">Landowners</a>
              </li>
              <li>
                <a href="#footer">About</a>
              </li>
            </ul>
          </nav>
        </div>
      </div>
    </header>
  );
}
