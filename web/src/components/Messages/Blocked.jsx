import { useState } from "react";
import { useBlocks } from "../../hooks/useInbox.js";
import Skeleton from "../Skeleton/Skeleton.jsx";

const ROLE = { student: "Student", owner: "Landowner" };

// "Blocked people", at the foot of the chat list: who I blocked, and a way back. Unblocking
// here also covers someone whose chats are gone (a deleted listing).
export default function Blocked({ onChange }) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  const blocks = useBlocks(open, onChange);

  async function unblock(userId) {
    setError("");
    try {
      await blocks.unblock(userId);
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="mx-blocked">
      <button type="button" className="mx-blocked-btn" aria-expanded={open} aria-controls="mxBlocked" onClick={() => setOpen((o) => !o)}>
        Blocked people
      </button>
      <div id="mxBlocked" hidden={!open}>
        {!blocks.ready ? (
          open && <Skeleton rows={2} label="Loading blocked people" />
        ) : blocks.failed ? (
          <p className="mx-blocked-note">Could not load the list. Try again later.</p>
        ) : blocks.rows.length === 0 ? (
          <p className="mx-blocked-note">You have not blocked anyone.</p>
        ) : (
          <ul>
            {blocks.rows.map((b) => (
              <li key={b.userId}>
                <span>
                  <b>{b.name}</b>
                  <small>{ROLE[b.role] ?? ""}</small>
                </span>
                <button type="button" className="mx-link" onClick={() => unblock(b.userId)}>
                  Unblock<span className="visually-hidden">{` ${b.name}`}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
        <p className="mx-err" role="alert">
          {error}
        </p>
      </div>
    </div>
  );
}
