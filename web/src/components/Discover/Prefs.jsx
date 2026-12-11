import { useEffect, useRef, useState } from "react";
import Icon from "../Icon/Icon.jsx";
import PrefsFields from "../PrefsFields/PrefsFields.jsx";
import { NO_PREFS } from "../../lib/match.js";
import { tasteSentence } from "../../lib/taste.js";

// The preferences dialog. Works on a copy, so Cancel (or Escape) changes nothing; Save hands the
// copy back. `open` shows it; `onDone(prefs | null)` closes it.
// `taste` is what the taste neuron has learned ({ n, say, likes, skips }); `onForget` resets it.
// `first`: the student's first visit to Discover with nothing set. The dialog then asks, once,
// before the feed: nothing has been learned yet, so that part is left out, and "Skip for now"
// takes the place of Reset.
export default function Prefs({ open, prefs, taste, onForget, onDone, first = false }) {
  const ref = useRef(null);
  const [draft, setDraft] = useState(prefs);

  useEffect(() => {
    const d = ref.current;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  const close = () => ref.current.close();
  const onBackdrop = (e) => e.target === ref.current && close();

  function save(e) {
    e.preventDefault();
    onDone(draft);
  }

  return (
    <dialog className="rep dc-prefs" ref={ref} aria-labelledby="dcPrefsT" onClose={() => onDone(null)} onClick={onBackdrop}>
      <button className="dlg-x" type="button" aria-label="Close" onClick={close}>
        <Icon name="close" />
      </button>
      <form className="rep-body" onSubmit={save}>
        <h2 id="dcPrefsT">What matters to you{first ? "?" : ""}</h2>
        <p className="rep-note">
          {first
            ? "Tell us once and Discover puts the best fits first. It stays in this browser, and you can change it anytime."
            : "Places that miss a must-have are left out. The rest are ordered by how well they match."}
        </p>

        <PrefsFields draft={draft} onChange={setDraft} />

        {!first && (
          <section className="dc-taste" aria-labelledby="dcTasteT">
            <h3 id="dcTasteT">What we've learned</h3>
            <p aria-live="polite">{tasteSentence(taste)}</p>
            <p className="rep-note">
              Learned in this browser from your hearts and the rooms you hid. What it learns is never sent anywhere.
            </p>
            {taste.n > 0 && (
              <button type="button" className="dc-link" onClick={onForget}>
                Forget what I like
              </button>
            )}
          </section>
        )}

        <div className="dc-prefs-acts">
          <button type="submit" className="btn btn-blue">
            Show my matches
          </button>
          {first ? (
            <button type="button" className="dc-link" onClick={close}>
              Skip for now
            </button>
          ) : (
            <button type="button" className="dc-link" onClick={() => setDraft(NO_PREFS)}>
              Reset
            </button>
          )}
        </div>
      </form>
    </dialog>
  );
}
