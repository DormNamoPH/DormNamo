import { useState } from "react";
import Icon from "../Icon/Icon.jsx";
import Report from "../Report/Report.jsx";
import { useReviews } from "../../hooks/useReviews.js";
import "./Reviews.css";

// "Comments and tenant ratings" on a room page. Only a student whose deal on this place was
// agreed in a DormNamo chat may write one, so every review comes from someone who lived there.
// These stars are DormNamo's own and are never mixed with the Google rating.
// Contract: docs/api.md, "Reviews".

const TOPICS = [
  ["water", "Water"],
  ["noise", "Quiet"], // stored as "noise"; 5 stars means quiet, so the label says what is rated
  ["landlord", "Landlord"],
  ["walk", "Walk to class"],
];
const EMPTY = { overall: null, water: null, noise: null, landlord: null, walk: null, body: "" };
const dateFmt = new Intl.DateTimeFormat("en-PH", { month: "short", year: "numeric" });

// Stars to look at: five icons, the first `value` (rounded) filled. One label for the lot.
function StarsShow({ value, small = false }) {
  const filled = Math.round(value);
  return (
    <span className={small ? "rv-stars is-small" : "rv-stars"} role="img" aria-label={`${value} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Icon key={n} name="star" className={n <= filled ? "is-on" : ""} fill={n <= filled ? "currentColor" : "none"} />
      ))}
    </span>
  );
}

// Stars to pick: five radio buttons drawn as stars, so arrow keys and screen readers work as
// they do on any radio group. A topic can be cleared again; the overall cannot.
function StarsPick({ name, legend, value, onChange, optional = false }) {
  return (
    <fieldset className="rv-pick">
      <legend>
        {legend}
        {optional && <span> optional</span>}
      </legend>
      <div className="rv-pick-row">
        {[1, 2, 3, 4, 5].map((n) => (
          <label key={n} className={value && n <= value ? "is-on" : ""}>
            <input type="radio" name={name} value={n} checked={value === n} onChange={() => onChange(n)} />
            <Icon name="star" fill={value && n <= value ? "currentColor" : "none"} />
            <span className="visually-hidden">{n === 1 ? "1 star" : `${n} stars`}</span>
          </label>
        ))}
        {optional && value != null && (
          <button type="button" className="rv-link" onClick={() => onChange(null)}>
            Clear<span className="visually-hidden">{` ${legend}`}</span>
          </button>
        )}
      </div>
    </fieldset>
  );
}

// Write a review, or change mine
function ReviewForm({ start, onSave, onCancel }) {
  // only the fields the form sends: the server refuses any other key (id, author, date...)
  const [f, setF] = useState(() =>
    start ? Object.fromEntries(Object.keys(EMPTY).map((k) => [k, start[k] ?? EMPTY[k]])) : EMPTY,
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const set = (k) => (v) => setF((old) => ({ ...old, [k]: v }));

  async function submit(e) {
    e.preventDefault();
    if (!f.overall) return setError("Pick the overall stars first.");
    if (f.body.trim().length < 10) return setError("Say a little more: at least 10 characters.");
    setBusy(true);
    setError("");
    try {
      await onSave({ ...f, body: f.body.trim() });
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <form className="rv-form" onSubmit={submit} noValidate>
      <StarsPick name="rvOverall" legend="Overall" value={f.overall} onChange={set("overall")} />
      <div className="rv-form-topics">
        {TOPICS.map(([k, label]) => (
          <StarsPick key={k} name={`rv-${k}`} legend={label} value={f[k]} onChange={set(k)} optional />
        ))}
      </div>
      <label className="rv-l" htmlFor="rvBody">
        What was it like to live here?
      </label>
      <textarea
        id="rvBody"
        rows={4}
        maxLength={2000}
        value={f.body}
        onChange={(e) => set("body")(e.target.value)}
        placeholder="e.g. Water is strong in the morning, weak after 7 pm. Quiet after 10. The landlord fixes things within a day."
      />
      <p className="rv-hint">Write about the place, not about other tenants by name. Your first name shows with it.</p>
      <p className="rv-err" role="alert">
        {error}
      </p>
      <div className="rv-acts">
        <button type="submit" className="btn btn-blue rv-go" disabled={busy}>
          {busy ? "Saving…" : start ? "Save changes" : "Post review"}
        </button>
        {onCancel && (
          <button type="button" className="rv-link" onClick={onCancel}>
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}

// The landowner's answer under one review
function ReplyForm({ start, onSave, onCancel }) {
  const [text, setText] = useState(start ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function submit(e) {
    e.preventDefault();
    if (!text.trim()) return setError("Write a reply first.");
    setBusy(true);
    try {
      await onSave(text.trim());
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }
  return (
    <form className="rv-replyform" onSubmit={submit} noValidate>
      <label className="visually-hidden" htmlFor="rvReply">
        Your public reply
      </label>
      <textarea id="rvReply" rows={3} maxLength={1000} value={text} onChange={(e) => setText(e.target.value)} placeholder="Thank them, or say what has changed since." />
      <p className="rv-err" role="alert">
        {error}
      </p>
      <div className="rv-acts">
        <button type="submit" className="btn btn-blue rv-go" disabled={busy}>
          {busy ? "Saving…" : "Post reply"}
        </button>
        <button type="button" className="rv-link" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  );
}

export default function Reviews({ h, user, onAuth }) {
  const reviews = useReviews(h.id, user);
  const [editing, setEditing] = useState(false); // my review's form is open
  const [deleting, setDeleting] = useState(false); // "Delete your review?" is showing
  const [replyTo, setReplyTo] = useState(null); // id of the review the landowner is answering
  const [reporting, setReporting] = useState(null); // { id, name } of the review being reported
  const [error, setError] = useState("");

  if (!reviews.ready) return <p className="ld-none">Loading reviews…</p>;
  const d = reviews.data;
  if (!d) return <p className="ld-none">Reviews could not be loaded. Try again later.</p>;

  const mine = d.reviews.find((r) => r.mine) ?? null;
  const others = d.reviews.filter((r) => !r.mine);
  const s = d.summary;

  async function act(fn) {
    setError("");
    try {
      await fn();
    } catch (err) {
      setError(err.message);
    }
  }

  // one review in the list. A plain function, not a component: a component declared in here would
  // be new on every render, and React would throw away a half-typed reply.
  function item(r) {
    const rated = TOPICS.filter(([k]) => r[k] != null);
    return (
      <li key={r.id} className={r.removed ? "rv-item is-removed" : "rv-item"}>
        <div className="rv-top">
          <StarsShow value={r.overall} />
          <b>{r.mine ? "You" : r.author}</b>
          <span className="rv-badge">Verified tenant</span>
          <small>
            {dateFmt.format(new Date(r.at))}
            {r.editedAt && " · edited"}
          </small>
        </div>
        {r.removed && (
          <p className="rv-removed">
            Taken down by DormNamo: {r.removed} Only you can see it. Delete it to write a new one.
          </p>
        )}
        <p className="rv-body">{r.body}</p>
        {rated.length > 0 && (
          <ul className="rv-tags">
            {rated.map(([k, label]) => (
              <li key={k}>
                {label} <b>{r[k]}</b>/5
              </li>
            ))}
          </ul>
        )}
        {r.reply && replyTo !== r.id && (
          <div className="rv-reply">
            <b>Landowner's reply</b>
            <p>{r.reply.body}</p>
          </div>
        )}
        {replyTo === r.id ? (
          <ReplyForm
            start={r.reply?.body}
            onSave={async (text) => {
              await reviews.reply(r.id, text);
              setReplyTo(null);
            }}
            onCancel={() => setReplyTo(null)}
          />
        ) : (
          <div className="rv-acts">
            {r.mine && !r.removed && (
              <button type="button" className="rv-link" onClick={() => setEditing(true)}>
                Edit
              </button>
            )}
            {r.mine && !deleting && (
              <button type="button" className="rv-link rv-danger" onClick={() => setDeleting(true)}>
                Delete
              </button>
            )}
            {d.canReply && !r.removed && (
              <button type="button" className="rv-link" onClick={() => setReplyTo(r.id)}>
                {r.reply ? "Edit reply" : "Reply"}
                <span className="visually-hidden">{` to ${r.author}`}</span>
              </button>
            )}
            {d.canReply && r.reply && (
              <button type="button" className="rv-link" onClick={() => act(() => reviews.unreply(r.id))}>
                Remove reply
              </button>
            )}
            {!r.mine && !d.canReply && (
              <button
                type="button"
                className="rv-link rv-quiet"
                onClick={() => (user ? setReporting({ id: r.id, name: r.author }) : onAuth("signin"))}
              >
                <Icon name="flag" />
                Report<span className="visually-hidden">{` ${r.author}'s review`}</span>
              </button>
            )}
          </div>
        )}
        {r.mine && deleting && (
          <div className="rv-confirm" role="group" aria-labelledby="rvDelQ">
            <p id="rvDelQ" role="alert">
              <strong>Are you sure you want to delete your review?</strong> This cannot be undone.
            </p>
            <div className="rv-acts">
              <button
                type="button"
                className="rv-del-yes"
                onClick={() =>
                  act(async () => {
                    await reviews.remove(r.id);
                    setDeleting(false);
                  })
                }
              >
                Yes, delete it
              </button>
              {/* the safe choice gets the keyboard first */}
              <button type="button" className="rv-link" autoFocus onClick={() => setDeleting(false)}>
                Keep it
              </button>
            </div>
          </div>
        )}
      </li>
    );
  }

  return (
    <div className="rv">
      {s.count > 0 ? (
        <div className="rv-sum">
          <p className="rv-big">
            <span aria-hidden="true">{s.overall.toFixed(1)}</span>
            <StarsShow value={s.overall} />
            <span className="rv-count">
              from {s.count} verified {s.count === 1 ? "tenant" : "tenants"}
            </span>
          </p>
          <ul className="rv-bars">
            {TOPICS.map(([k, label]) => {
              const t = s.topics[k];
              return (
                <li key={k}>
                  <span>{label}</span>
                  <span className="rv-bar" aria-hidden="true">
                    <span style={{ width: `${((t.avg ?? 0) / 5) * 100}%` }} />
                  </span>
                  <span className="rv-bar-n">
                    {t.count ? (
                      <>
                        {t.avg.toFixed(1)}
                        <span className="visually-hidden">{` out of 5 from ${t.count}`}</span>
                      </>
                    ) : (
                      "–"
                    )}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      ) : (
        <p className="ld-empty">
          <Icon name="message" />
          No tenant reviews yet. Students who agree a deal here through DormNamo can say what it was really like: water,
          noise, the landlord, the walk to class.
        </p>
      )}
      <p className="rv-note">
        Only students who agreed a deal on this place in DormNamo can review it. Separate from the Google rating.
      </p>

      {/* write: a tenant without a review yet, or changing theirs */}
      {d.canReview && (!mine || editing) && (
        <div className="rv-write">
          <h4>{mine ? "Change your review" : "You lived here: how was it?"}</h4>
          <ReviewForm
            key={mine?.id ?? "new"}
            start={mine && editing ? mine : null}
            onSave={async (fields) => {
              await reviews.save(fields);
              setEditing(false);
            }}
            onCancel={mine ? () => setEditing(false) : null}
          />
        </div>
      )}
      {!user && (
        <p className="rv-note">
          Lived here and agreed your deal on DormNamo?{" "}
          <button type="button" className="rv-link" onClick={() => onAuth("signin")}>
            Sign in to review it
          </button>
        </p>
      )}

      <p className="rv-err" role="alert">
        {error}
      </p>

      {(mine || others.length > 0) && (
        <ul className="rv-list">
          {mine && !editing && item(mine)}
          {others.map(item)}
        </ul>
      )}

      <Report
        key={reporting ? `rv${reporting.id}` : "shut"}
        target={reporting ? { kind: "review", id: reporting.id, name: reporting.name } : null}
        onClose={() => setReporting(null)}
      />
    </div>
  );
}
