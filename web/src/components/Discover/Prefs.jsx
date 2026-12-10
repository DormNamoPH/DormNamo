import { useEffect, useRef, useState } from "react";
import Icon from "../Icon/Icon.jsx";
import { AMS, SCHOOLS } from "../../data/houses.js";
import { formatPeso } from "../../lib/format.js";
import { NO_PREFS } from "../../lib/match.js";
import { tasteSentence } from "../../lib/taste.js";

const DISTANCES = [null, 0.5, 1, 2];
const BUDGETS = [null, 2000, 3000, 4000, 6000];
const TYPES = ["Dormitory", "Boarding house", "Apartment"];
// A value saved from Namo ("under 3,500") may not be one of the fixed choices: it joins the list, in order.
const withOwn = (list, v) => (v == null || list.includes(v) ? list : [...list, v].sort((a, b) => (a ?? -1) - (b ?? -1)));

const GENDERS = [
  ["any", "Anyone"],
  ["female", "Female students"],
  ["male", "Male students"],
];

// The preferences dialog. Works on a copy, so Cancel (or Escape) changes nothing; Save hands the
// copy back. `open` shows it; `onDone(prefs | null)` closes it.
// `taste` is what the taste neuron has learned ({ n, say, likes, skips }); `onForget` resets it.
export default function Prefs({ open, prefs, taste, onForget, onDone }) {
  const ref = useRef(null);
  const [draft, setDraft] = useState(prefs);

  useEffect(() => {
    const d = ref.current;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  const set = (k, v) => setDraft((p) => ({ ...p, [k]: v }));
  const flip = (k, v) => setDraft((p) => ({ ...p, [k]: p[k].includes(v) ? p[k].filter((x) => x !== v) : [...p[k], v] }));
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
        <h2 id="dcPrefsT">What matters to you</h2>
        <p className="rep-note">Places that miss a must-have are left out. The rest are ordered by how well they match.</p>

        <label className="dc-f">
          <span>Near</span>
          <select value={draft.school} onChange={(e) => set("school", e.target.value)}>
            {SCHOOLS.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
        <label className="dc-f">
          <span>Within (straight line)</span>
          <select value={draft.within ?? ""} onChange={(e) => set("within", e.target.value ? Number(e.target.value) : null)}>
            {withOwn(DISTANCES, draft.within).map((d) => (
              <option key={d ?? "any"} value={d ?? ""}>
                {d == null ? "Any distance" : d < 1 ? `${Math.round(d * 1000)} m` : `${d} km`}
              </option>
            ))}
          </select>
        </label>
        <label className="dc-f">
          <span>Budget a month</span>
          <select value={draft.budget ?? ""} onChange={(e) => set("budget", e.target.value ? Number(e.target.value) : null)}>
            {withOwn(BUDGETS, draft.budget).map((b) => (
              <option key={b ?? "any"} value={b ?? ""}>
                {b == null ? "Any rent" : `Up to ${formatPeso(b)}`}
              </option>
            ))}
          </select>
        </label>
        {draft.budget != null && <p className="dc-hint">Places that do not publish their rent are left out while a budget is set.</p>}

        <fieldset className="dc-chips">
          <legend>Room type</legend>
          {TYPES.map((t) => (
            <label key={t}>
              <input type="checkbox" checked={draft.types.includes(t)} onChange={() => flip("types", t)} />
              {t}
            </label>
          ))}
        </fieldset>
        <fieldset className="dc-chips">
          <legend>For</legend>
          {GENDERS.map(([v, label]) => (
            <label key={v}>
              <input type="radio" name="dcGender" checked={draft.gender === v} onChange={() => set("gender", v)} />
              {label}
            </label>
          ))}
        </fieldset>
        <fieldset className="dc-chips">
          <legend>Nice to have</legend>
          {AMS.map((a) => (
            <label key={a}>
              <input type="checkbox" checked={draft.want.includes(a)} onChange={() => flip("want", a)} />
              {a}
            </label>
          ))}
        </fieldset>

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

        <div className="dc-prefs-acts">
          <button type="submit" className="btn btn-blue">
            Show my matches
          </button>
          <button type="button" className="dc-link" onClick={() => setDraft(NO_PREFS)}>
            Reset
          </button>
        </div>
      </form>
    </dialog>
  );
}
