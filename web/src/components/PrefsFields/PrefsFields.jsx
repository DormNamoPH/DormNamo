import { useId } from "react";
import Dropdown from "../Dropdown/Dropdown.jsx";
import { AMS, SCHOOLS } from "../../data/houses.js";
import { formatPeso } from "../../lib/format.js";
import "./PrefsFields.css";

// The room preferences as form fields: school, distance, budget, room type, who it's for and
// must-haves. One set of fields for both places that ask, Discover's preferences dialog and the
// welcome step (components/Setup), so the two always ask the same thing.
// `draft` is the preferences (lib/match.js, NO_PREFS); `onChange(next)` gets a changed copy.
// The menus are the site's own Dropdown, as in the hero and the listing form, not native selects.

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

const SCHOOL_OPTIONS = SCHOOLS.map((s) => ({ value: s, label: s }));
// Dropdown values are strings: "" is "any", a number is kept as its text
const toNum = (v) => (v === "" ? null : Number(v));
const distanceLabel = (d) => (d == null ? "Any distance" : d < 1 ? `${Math.round(d * 1000)} m` : `${d} km`);
const budgetLabel = (b) => (b == null ? "Any rent" : `Up to ${formatPeso(b)}`);

export default function PrefsFields({ draft, onChange }) {
  const id = useId().replace(/:/g, ""); // unique on the page; Dropdown builds element ids from it
  const set = (k, v) => onChange({ ...draft, [k]: v });
  const flip = (k, v) => set(k, draft[k].includes(v) ? draft[k].filter((x) => x !== v) : [...draft[k], v]);

  const within = withOwn(DISTANCES, draft.within).map((d) => ({ value: d == null ? "" : String(d), label: distanceLabel(d) }));
  const budget = withOwn(BUDGETS, draft.budget).map((b) => ({ value: b == null ? "" : String(b), label: budgetLabel(b) }));

  return (
    <div className="pf">
      <div className="pf-menus">
        <div className="pf-field pf-wide">
          <span id={`${id}NearL`}>Near</span>
          <Dropdown id={`${id}Near`} labelId={`${id}NearL`} className="pf-dd" options={SCHOOL_OPTIONS} value={draft.school} onChange={(v) => set("school", v)} />
        </div>
        <div className="pf-field">
          <span id={`${id}WithinL`}>Within (straight line)</span>
          <Dropdown
            id={`${id}Within`}
            labelId={`${id}WithinL`}
            className="pf-dd"
            options={within}
            value={draft.within == null ? "" : String(draft.within)}
            onChange={(v) => set("within", toNum(v))}
          />
        </div>
        <div className="pf-field">
          <span id={`${id}BudgetL`}>Budget a month</span>
          <Dropdown
            id={`${id}Budget`}
            labelId={`${id}BudgetL`}
            className="pf-dd"
            options={budget}
            value={draft.budget == null ? "" : String(draft.budget)}
            onChange={(v) => set("budget", toNum(v))}
          />
        </div>
      </div>
      {/* most owners don't publish rent yet, so a budget hides most places: say so the moment it is set */}
      {draft.budget != null && <p className="pf-hint">Places that do not publish their rent are left out while a budget is set.</p>}

      <fieldset className="pf-chips">
        <legend>Room type</legend>
        {TYPES.map((t) => (
          <label key={t}>
            <input type="checkbox" checked={draft.types.includes(t)} onChange={() => flip("types", t)} />
            {t}
          </label>
        ))}
      </fieldset>
      <fieldset className="pf-chips">
        <legend>For</legend>
        {GENDERS.map(([v, label]) => (
          <label key={v}>
            <input type="radio" name={`${id}Gender`} checked={draft.gender === v} onChange={() => set("gender", v)} />
            {label}
          </label>
        ))}
      </fieldset>
      <fieldset className="pf-chips">
        <legend>Nice to have</legend>
        {AMS.map((a) => (
          <label key={a}>
            <input type="checkbox" checked={draft.want.includes(a)} onChange={() => flip("want", a)} />
            {a}
          </label>
        ))}
      </fieldset>
    </div>
  );
}
