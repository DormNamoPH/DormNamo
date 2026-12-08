import { useEffect, useId, useRef, useState } from "react";
import Icon from "../Icon/Icon.jsx";

// The emoji button beside the message box: a small grid of common emoji, no library.
// Phones and Windows (Win + .) already have a full emoji keyboard; this is the quick way on a
// computer. Hidden on phone widths in Messages.css, since the phone keyboard does it better.
// Each one is written as its code points with a name, so a screen reader says "thumbs up",
// not nothing. `onPick(char)` puts it into the message.

const EMOJI = [
  ["grinning face", 0x1f600],
  ["face with tears of joy", 0x1f602],
  ["smiling face", 0x1f60a],
  ["slightly smiling face", 0x1f642],
  ["winking face", 0x1f609],
  ["grinning face with sweat", 0x1f605],
  ["smiling face with heart eyes", 0x1f60d],
  ["thinking face", 0x1f914],
  ["surprised face", 0x1f62e],
  ["crying face", 0x1f622],
  ["folded hands", 0x1f64f],
  ["waving hand", 0x1f44b],
  ["thumbs up", 0x1f44d],
  ["thumbs down", 0x1f44e],
  ["OK hand", 0x1f44c],
  ["raising hands", 0x1f64c],
  ["red heart", 0x2764, 0xfe0f],
  ["party popper", 0x1f389],
  ["check mark", 0x2705],
  ["cross mark", 0x274c],
  ["house", 0x1f3e0],
  ["key", 0x1f511],
  ["round pushpin", 0x1f4cd],
  ["money with wings", 0x1f4b8],
].map(([name, ...points]) => ({ name, char: String.fromCodePoint(...points) }));

export default function Emoji({ onPick }) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);
  const buttonRef = useRef(null);
  const panelId = useId();

  // A click anywhere else closes it, as any menu does. Only listening while it is open.
  useEffect(() => {
    if (!open) return;
    const away = (e) => {
      if (!wrapRef.current?.contains(e.target)) setOpen(false);
    };
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [open]);

  // Escape closes it and puts the keyboard back on the button, so nobody is left nowhere
  function onKey(e) {
    if (e.key === "Escape") {
      e.stopPropagation();
      setOpen(false);
      buttonRef.current?.focus();
    }
  }

  return (
    <div className="mx-emo" ref={wrapRef} onKeyDown={onKey}>
      <button
        type="button"
        ref={buttonRef}
        className="mx-tool"
        aria-expanded={open}
        aria-controls={panelId}
        aria-label="Emoji"
        title="Emoji"
        onClick={() => setOpen((o) => !o)}
      >
        <Icon name="smile" />
      </button>
      {/* stays open after a pick, so several can go in a row */}
      <div id={panelId} className="mx-emo-p" role="group" aria-label="Emoji" hidden={!open}>
        {EMOJI.map((e) => (
          <button key={e.name} type="button" aria-label={e.name} title={e.name} onClick={() => onPick(e.char)}>
            {e.char}
          </button>
        ))}
      </div>
    </div>
  );
}
