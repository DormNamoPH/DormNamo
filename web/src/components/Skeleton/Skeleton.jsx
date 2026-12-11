import "./Skeleton.css";

// Grey shapes of what is coming, shown while the server answers, so the page has its layout at
// once instead of a "Loading…" line and a jump. Only where there is nothing real to show yet:
// listings never need it (the page starts from houses.js). Every hook it waits on ends in
// "ready" even when the request fails, so a skeleton always gives way to rows or a message.
//
// kind: "threads" (the chat list), "chat" (message bubbles), "cards" (Review, My listings),
// "lines" (Nearby, blocked people). Screen readers hear `label` once; the shapes are hidden.

const WIDTHS = [72, 55, 84, 63, 46]; // varied line lengths read as text, not as a table

export default function Skeleton({ kind = "lines", rows = 3, label = "Loading" }) {
  const n = Array.from({ length: rows }, (_, i) => i);
  return (
    <div className={`sk sk-${kind}`} role="status">
      <span className="visually-hidden">{label}…</span>
      {n.map((i) => (
        <div key={i} className="sk-row" aria-hidden="true">
          {kind === "threads" && (
            <>
              <span className="sk-bone sk-dot" />
              <span className="sk-col">
                <span className="sk-bone" style={{ width: `${WIDTHS[i % 5] - 20}%` }} />
                <span className="sk-bone sk-thin" style={{ width: `${WIDTHS[(i + 2) % 5]}%` }} />
              </span>
            </>
          )}
          {/* bubbles take turns, theirs on the left and mine on the right, as a chat does */}
          {kind === "chat" && <span className={`sk-bone sk-bubble ${i % 2 ? "is-mine" : ""}`} style={{ width: `${WIDTHS[i % 5] - 10}%` }} />}
          {kind === "cards" && (
            <span className="sk-card">
              <span className="sk-bone sk-title" style={{ width: `${WIDTHS[i % 5] - 25}%` }} />
              <span className="sk-bone sk-thin" style={{ width: `${WIDTHS[(i + 1) % 5]}%` }} />
              <span className="sk-bone sk-thin" style={{ width: "28%" }} />
            </span>
          )}
          {kind === "lines" && (
            <>
              <span className="sk-bone sk-dot sk-small" />
              <span className="sk-bone" style={{ width: `${WIDTHS[i % 5]}%` }} />
            </>
          )}
        </div>
      ))}
    </div>
  );
}
