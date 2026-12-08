import { useState } from "react";
import Dropdown from "../Dropdown/Dropdown.jsx";
import Icon from "../Icon/Icon.jsx";
import { AMS, SCHOOLS } from "../../data/houses.js";
import { PRICE_FLOOR, WITHIN, activeCount, priceCap } from "../../lib/filters.js";
import { formatPeso } from "../../lib/format.js";
import "./Filters.css";

const NEAR_OPTIONS = [{ value: "", label: "Any school" }, ...SCHOOLS.map((s) => ({ value: s, label: s }))];

// The filter panel. Everything filters as you go: each control calls onFilter({ key: value }).
// Kept short on purpose: one line of label per field, notes only when they change what you see.
export default function Filters({ filters, onFilter, searchText, onSearchText, roomTypes, top, onShowAll }) {
  const [panelOpen, setPanelOpen] = useState(false); // phones only: the panel folds away
  const count = activeCount(filters);

  const price = filters.max ?? top;
  const priceText = filters.max == null ? "Any" : formatPeso(filters.max);
  const fill = (((price - PRICE_FLOOR) / (top - PRICE_FLOOR)) * 100).toFixed(1) + "%";

  // chips are toggles: a tap adds the value to the list, a second tap takes it out
  function chips(key, values) {
    return values.map((v) => {
      const on = filters[key].includes(v);
      const next = on ? filters[key].filter((x) => x !== v) : [...filters[key], v];
      return (
        <button key={v} className="chip" type="button" aria-pressed={on} onClick={() => onFilter({ [key]: next })}>
          {v}
        </button>
      );
    });
  }

  return (
    <aside className={panelOpen ? "filters is-open" : "filters"} aria-labelledby="fTitle">
      <div className="f-head">
        <h3 id="fTitle">
          Filters{" "}
          <span className="f-count" hidden={!count}>
            {count}
          </span>
        </h3>
        <button className="f-toggle" type="button" aria-expanded={panelOpen} aria-controls="fBody" onClick={() => setPanelOpen(!panelOpen)}>
          <Icon name="sliders" />
          Filters
          <span className="f-count" hidden={!count}>
            {count}
          </span>
        </button>
        <button className="f-clear" type="button" hidden={!count} onClick={onShowAll}>
          Show all rooms
        </button>
      </div>

      <div className="f-body" id="fBody">
        <div className="f-field">
          <label className="f-lab" htmlFor="fQ">
            Search
          </label>
          <span className="f-search">
            <Icon name="search" />
            <input
              type="search"
              id="fQ"
              placeholder="Name or area, e.g. Tibanga"
              autoComplete="off"
              enterKeyHint="search"
              spellCheck="false"
              value={searchText}
              onChange={(e) => onSearchText(e.target.value)}
            />
          </span>
        </div>

        {/* With one school, "Near" filters nothing, so it waits until there is a second */}
        {SCHOOLS.length > 1 && (
          <Dropdown id="fNear" labelId="fNearL" className="f-field dd f-dd" options={NEAR_OPTIONS} value={filters.near} onChange={(near) => onFilter({ near })}>
            <span className="f-lab" id="fNearL">
              Near
            </span>
          </Dropdown>
        )}

        {/* native radios, drawn as one segmented row: arrow keys move between them */}
        <fieldset className="f-field">
          <legend className="f-lab">
            Distance <span>straight line from {filters.near || SCHOOLS[0]}</span>
          </legend>
          <div className="f-seg">
            {WITHIN.map((w) => (
              <label key={w.label}>
                <input
                  type="radio"
                  name="fWithin"
                  className="visually-hidden"
                  checked={filters.within === w.value}
                  onChange={() => onFilter({ within: w.value })}
                />
                <span>{w.label}</span>
              </label>
            ))}
          </div>
          {filters.within != null && <p className="f-note">Hides places that haven't given a distance yet.</p>}
        </fieldset>

        <div className="f-field">
          <div className="f-range-h">
            <label className="f-lab" htmlFor="fP">
              Max price
            </label>
            <output id="fPv" htmlFor="fP">
              {priceText}
            </output>
          </div>
          {/* the top stop means "Any" (no cap) */}
          <input
            type="range"
            id="fP"
            min={PRICE_FLOOR}
            max={top}
            step="100"
            value={price}
            style={{ "--fill": fill }}
            aria-valuetext={filters.max == null ? "Any price" : `Up to ${priceText}`}
            onChange={(e) => onFilter({ max: priceCap(e.target.value, top) })}
          />
          {filters.max != null && <p className="f-note">A month. Hides places that haven't posted rent.</p>}
        </div>

        <fieldset className="f-field">
          <legend className="f-lab">Room type</legend>
          <div className="chips">{chips("types", roomTypes)}</div>
        </fieldset>

        <fieldset className="f-field">
          <legend className="f-lab">Must have</legend>
          <div className="chips">{chips("am", AMS)}</div>
        </fieldset>
      </div>
    </aside>
  );
}
