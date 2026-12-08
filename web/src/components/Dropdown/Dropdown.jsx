import { useEffect, useRef, useState } from "react";
import Icon from "../Icon/Icon.jsx";
import "./Dropdown.css";

// A select drawn as a button plus a listbox. Native select menus take their look from the
// browser and OS (a dark theme turns them dark), so this one draws its own.
// The whole field (className, e.g. "field" or "dd sort") is the hit area; children are its label.
// Keyboard: Enter, Space, Up and Down open; arrows, Home and End move; Enter or Space picks;
// Escape and Tab close. Typing a letter jumps to the next option starting with it.
export default function Dropdown({ id, labelId, className, options, value, onChange, children }) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0); // the highlighted row while open
  const fieldRef = useRef(null);
  const buttonRef = useRef(null);
  const listRef = useRef(null);

  const selected = Math.max(0, options.findIndex((o) => o.value === value));

  function openList() {
    setActive(selected);
    setOpen(true);
  }

  function close(refocus) {
    setOpen(false);
    if (refocus) buttonRef.current.focus({ preventScroll: true });
  }

  function pick(i) {
    if (i !== selected) onChange(options[i].value);
    close(true);
  }

  // While open: focus the list, and close on a click outside or Escape anywhere.
  // Only one list is open at a time, because a click on another field is outside this one.
  useEffect(() => {
    if (!open) return;
    listRef.current.focus({ preventScroll: true });
    const onClick = (e) => {
      if (!fieldRef.current.contains(e.target)) setOpen(false);
    };
    const onKey = (e) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("click", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("click", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  // keep the highlighted row inside the list's scroll area
  useEffect(() => {
    const list = listRef.current;
    const row = list.children[active];
    if (!open || !row) return;
    if (row.offsetTop < list.scrollTop) list.scrollTop = row.offsetTop;
    else if (row.offsetTop + row.offsetHeight > list.scrollTop + list.clientHeight)
      list.scrollTop = row.offsetTop + row.offsetHeight - list.clientHeight;
  }, [open, active]);

  // While the list is open, a press on the field must not move focus: the list's blur would
  // close it and the click would open it again.
  function onFieldMouseDown(e) {
    if (open) e.preventDefault();
  }

  function onFieldClick(e) {
    if (listRef.current.contains(e.target)) return;
    if (open) close(true);
    else openList();
  }

  function onButtonKeyDown(e) {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      openList();
    }
  }

  function onListKeyDown(e) {
    const last = options.length - 1;
    const k = e.key;
    if (k === "ArrowDown") setActive(Math.min(last, active + 1));
    else if (k === "ArrowUp") setActive(Math.max(0, active - 1));
    else if (k === "Home") setActive(0);
    else if (k === "End") setActive(last);
    else if (k === "Enter" || k === " ") pick(active);
    else if (k === "Escape") close(true);
    else if (k === "Tab") return close(false); // let focus move on to the next field
    else if (k.length === 1) {
      for (let n = 1; n <= options.length; n++) {
        const j = (active + n) % options.length;
        if (options[j].label.charAt(0).toLowerCase() === k.toLowerCase()) {
          setActive(j);
          break;
        }
      }
    } else return;
    e.preventDefault();
  }

  return (
    <div ref={fieldRef} className={open ? `${className} is-open` : className} onMouseDown={onFieldMouseDown} onClick={onFieldClick}>
      {children}
      <span className="sel">
        <button
          ref={buttonRef}
          type="button"
          className="dd-btn"
          id={`${id}Btn`}
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-controls={`${id}List`}
          aria-labelledby={`${labelId} ${id}Btn`}
          onKeyDown={onButtonKeyDown}
        >
          <span className="dd-value">{options[selected].label}</span>
        </button>
        <Icon name="chevron" />
      </span>
      <ul
        ref={listRef}
        className="dd-list"
        id={`${id}List`}
        role="listbox"
        aria-labelledby={labelId}
        aria-activedescendant={open ? `${id}Opt${active}` : undefined}
        tabIndex={-1}
        hidden={!open}
        onKeyDown={onListKeyDown}
        onBlur={(e) => {
          if (!fieldRef.current.contains(e.relatedTarget)) close(false);
        }}
      >
        {options.map((o, i) => (
          <li
            key={o.value}
            id={`${id}Opt${i}`}
            role="option"
            aria-selected={i === selected}
            className={open && i === active ? "dd-opt is-active" : "dd-opt"}
            onMouseMove={() => i !== active && setActive(i)}
            onClick={(e) => {
              e.stopPropagation();
              pick(i);
            }}
          >
            {o.label}
          </li>
        ))}
      </ul>
    </div>
  );
}
