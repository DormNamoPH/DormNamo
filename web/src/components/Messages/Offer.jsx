import { useState } from "react";
import Icon from "../Icon/Icon.jsx";
import { formatPeso } from "../../lib/format.js";
import { inAYear, moveInText, todayHere } from "../../lib/offers.js";

// Offers in a chat (Messages, phase 2): the card that shows one, and the form that makes one.
// The rules (who may answer, one open offer at a time) are the server's; see messages.js.

const STATUS = {
  accepted: "Accepted",
  declined: "Declined",
  withdrawn: "Withdrawn",
  replaced: "Replaced by a newer offer",
  cancelled: "Agreed, then cancelled",
};

// One offer in the chat. `status` comes from offerStatus(); `onAnswer(action)` sends
// "accept", "decline" or "withdraw" and throws with the server's words.
export function OfferCard({ m, status, onAnswer }) {
  const [confirming, setConfirming] = useState(false); // accepting asks once more: it agrees the deal
  const [busy, setBusy] = useState(false);
  const open = status === "open";

  async function act(action) {
    setBusy(true);
    try {
      await onAnswer(action);
    } finally {
      setBusy(false);
      setConfirming(false);
    }
  }

  return (
    <div className={`mx-card mx-offer is-${status}`}>
      <span className="mx-card-k">
        <Icon name="key" />
        {m.data.replaces ? "Counter-offer" : "Offer"}
      </span>
      <b className="mx-offer-rent">
        {formatPeso(m.data.rent)}
        <small> a month</small>
      </b>
      <span className="mx-offer-day">Move in {moveInText(m.data.moveIn)}</span>
      {m.body && <p>{m.body}</p>}

      <span className="mx-offer-st">
        {open ? (m.mine ? "Waiting for their answer" : "Waiting for your answer") : STATUS[status]}
      </span>

      {open && m.mine && (
        <div className="mx-offer-acts">
          <button type="button" className="mx-offer-no" disabled={busy} onClick={() => act("withdraw")}>
            Withdraw
          </button>
        </div>
      )}
      {open && !m.mine && !confirming && (
        <div className="mx-offer-acts">
          <button type="button" className="mx-offer-yes" disabled={busy} onClick={() => setConfirming(true)}>
            Accept
          </button>
          <button type="button" className="mx-offer-no" disabled={busy} onClick={() => act("decline")}>
            Decline
          </button>
        </div>
      )}
      {open && !m.mine && confirming && (
        <div className="mx-offer-confirm" role="group" aria-label="Confirm accepting">
          <p>
            Agree to {formatPeso(m.data.rent)} a month from {moveInText(m.data.moveIn)}? This settles the deal in
            this chat.
          </p>
          <div className="mx-offer-acts">
            <button type="button" className="mx-offer-yes" disabled={busy} onClick={() => act("accept")}>
              {busy ? "Accepting…" : "Yes, accept"}
            </button>
            <button type="button" className="mx-offer-no" disabled={busy} onClick={() => setConfirming(false)}>
              Not yet
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// The "Make an offer" form, above the message box. `listedRent` (or null) starts the rent field
// when the place publishes one; nothing is guessed when it does not. `onSend(fields)` throws with
// the server's words.
export function OfferForm({ listedRent, isCounter, onSend, onCancel }) {
  const [rent, setRent] = useState(listedRent == null ? "" : String(listedRent));
  const [moveIn, setMoveIn] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(e) {
    e.preventDefault();
    const pesos = Number(rent);
    if (!Number.isInteger(pesos) || pesos < 500 || pesos > 100000) {
      return setError("Rent is whole pesos a month, from ₱500 to ₱100,000.");
    }
    if (!moveIn) return setError("Pick the day you would move in.");
    setBusy(true);
    setError("");
    try {
      await onSend({ rent: pesos, moveIn, note: note.trim() || undefined });
    } catch (err) {
      setError(err.message.replace(/^\w+: /, "")); // "moveIn: ..." reads better without the field
      setBusy(false);
    }
  }

  return (
    <form className="mx-offer-form" onSubmit={submit} noValidate aria-label={isCounter ? "Counter-offer" : "Make an offer"}>
      <p className="mx-offer-form-h">
        {isCounter ? "Counter-offer" : "Make an offer"}
        <small>{isCounter ? "It replaces the offer waiting for an answer." : "The other person can accept or decline it."}</small>
      </p>
      <div className="mx-offer-fields">
        <label>
          Rent a month (₱)
          <input
            type="number"
            inputMode="numeric"
            min={500}
            max={100000}
            step={50}
            value={rent}
            onChange={(e) => setRent(e.target.value)}
            placeholder="e.g. 3000"
            required
          />
        </label>
        <label>
          Move-in day
          <input type="date" min={todayHere()} max={inAYear()} value={moveIn} onChange={(e) => setMoveIn(e.target.value)} required />
        </label>
      </div>
      <label className="mx-offer-note">
        <span>
          Note <small>Optional</small>
        </span>
        <input type="text" maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. For one person, staying the whole school year" />
      </label>
      <p className="mx-offer-err" role="alert">
        {error}
      </p>
      <div className="mx-offer-acts">
        <button type="submit" className="mx-offer-yes" disabled={busy}>
          {busy ? "Sending…" : "Send offer"}
        </button>
        <button type="button" className="mx-offer-no" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  );
}
