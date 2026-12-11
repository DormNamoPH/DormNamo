import { useEffect, useRef, useState } from "react";
import Icon from "../Icon/Icon.jsx";
import { CHAT_REASONS, LISTING_REASONS, REVIEW_REASONS } from "../../lib/reports.js";
import { sendReport } from "../../hooks/useReports.js";
import "./Report.css";

// "Report": tell an admin about a listing, a chat or a review. `target` is { kind: "listing" | "thread" | "review",
// id, name } while open, null when closed. Give it a `key` that changes with the target, so each
// report starts with an empty form.
export default function Report({ target, onClose }) {
  const dialogRef = useRef(null);
  const [reason, setReason] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (target && !dialog.open) dialog.showModal();
    if (!target && dialog.open) dialog.close();
  }, [target]);

  const isChat = target?.kind === "thread";
  const isReview = target?.kind === "review";
  const reasons = isChat ? CHAT_REASONS : isReview ? REVIEW_REASONS : LISTING_REASONS;

  async function submit(e) {
    e.preventDefault();
    if (!reason) return setError("Pick what is wrong first.");
    setBusy(true);
    setError("");
    try {
      await sendReport(target.kind, target.id, reason, note);
      setSent(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  const close = () => dialogRef.current.close();
  const onBackdrop = (e) => e.target === dialogRef.current && close();

  return (
    <dialog className="rep" ref={dialogRef} aria-labelledby="repTitle" onClose={onClose} onClick={onBackdrop}>
      <button className="dlg-x" type="button" aria-label="Close" onClick={close}>
        <Icon name="close" />
      </button>

      {sent ? (
        <div className="rep-body" role="status">
          <h2 id="repTitle">Thanks for telling us</h2>
          <p className="rep-note">
            An admin will look at it.
            {isChat
              ? " You can keep chatting, or stop replying. Never send money before you have seen the room."
              : isReview
                ? " The review stays up until then."
                : " Until then, confirm everything with the owner before you pay."}
          </p>
          <button type="button" className="btn btn-blue rep-go" onClick={close}>
            Done
          </button>
        </div>
      ) : (
        <form className="rep-body" onSubmit={submit} noValidate>
          <h2 id="repTitle">{isChat ? "Report this conversation" : isReview ? "Report this review" : "Report this listing"}</h2>
          <p className="rep-note">
            {isChat
              ? "An admin will read this conversation to check. Nobody else sees your report."
              : isReview
                ? `${target?.name ?? "A tenant"}'s review. Its author is not told who reported it.`
                : `About ${target?.name ?? "this place"}. The owner is not told who reported it.`}
          </p>

          <fieldset className="rep-reasons">
            <legend>What is wrong?</legend>
            {reasons.map(([k, label]) => (
              <label key={k} className="rep-reason">
                <input type="radio" name="reason" value={k} checked={reason === k} onChange={() => setReason(k)} />
                {label}
              </label>
            ))}
          </fieldset>

          <label className="rep-l" htmlFor="repNote">
            Anything an admin should know? <span>Optional</span>
          </label>
          <textarea
            id="repNote"
            rows={3}
            maxLength={500}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder={
              isChat
                ? "e.g. Asked me to pay a deposit before I could visit."
                : isReview
                  ? "e.g. This person never lived here."
                  : "e.g. The rent is ₱4,500, not ₱2,000."
            }
          />

          <p className="rep-err" role="alert">
            {error}
          </p>
          <button type="submit" className="btn btn-blue rep-go" disabled={busy}>
            {busy ? "Sending…" : "Send report"}
          </button>
        </form>
      )}
    </dialog>
  );
}
