import { useState } from "react";
import Dropdown from "../Dropdown/Dropdown.jsx";
import Icon from "../Icon/Icon.jsx";
import { AMS, SCHOOLS } from "../../data/houses.js";
import { DIST_FLOOR, PRICE_FLOOR, activeCount, distanceCap, distanceLabel, priceCap } from "../../lib/filters.js";
import { formatPeso } from "../../lib/format.js";
import "./Filters.css";

const NEAR_OPTIONS = [{ value: "", label: "Any school" }, ...SCHOOLS.map((s) => ({ value: s, label: s }))];

// The filter panel. Everything filters as you go: each control calls onFilter({ key: value }).
// Kept minimal on purpose: labels only where the control does not explain itself, one line for
// Near, and a note only while a filter hides places the student might not expect it to.
export default function Filters({ filters, onFilter, searchText, onSearchText, roomTypes, top, distTop, onShowAll }) {
  const [panelOpen, setPanelOpen] = useState(false); // phones only: the panel folds away
  const count = activeCount(filters);

  const price = filters.max ?? top;
  const priceText = filters.max == null ? "Any" : formatPeso(filters.max);
  const fill = (((price - PRICE_FLOOR) / (top - PRICE_FLOOR)) * 100).toFixed(1) + "%";

  const dist = filters.within ?? distTop;
  const distText = filters.within == null ? "Any" : `Within ${distanceLabel(filters.within)}`;
  const distFill = (((dist - DIST_FLOOR) / (distTop - DIST_FLOOR)) * 100).toFixed(1) + "%";
  // with Any school, each place is measured from the school it is listed near
  const from = filters.near || "each place's own school";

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
          <label className="visually-hidden" htmlFor="fQ">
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

        {/* one line: "Near" on the left, the school as plain text on the right, like Sort by */}
        <Dropdown id="fNear" labelId="fNearL" className="f-field dd f-near" options={NEAR_OPTIONS} value={filters.near} onChange={(near) => onFilter({ near })}>
          <span className="f-lab" id="fNearL">
            Near
          </span>
        </Dropdown>

        <div className="f-field">
          <div className="f-range-h">
            <label className="f-lab" htmlFor="fD">
              Distance
            </label>
            <output htmlFor="fD">{distText}</output>
          </div>
          {/* the top stop means "Any" (no limit); 100 m steps */}
          <input
            type="range"
            id="fD"
            className="f-range"
            min={DIST_FLOOR}
            max={distTop}
            step="0.1"
            value={dist}
            style={{ "--fill": distFill }}
            aria-valuetext={filters.within == null ? "Any distance" : `${distText} of ${from}, in a straight line`}
            onChange={(e) => onFilter({ within: distanceCap(e.target.value, distTop) })}
          />
          {/* while it is on: a straight line is not the walk, and unmeasured places drop out */}
          {filters.within != null && (
            <p className="f-note">Straight line from {from}. Hides places with no distance yet.</p>
          )}
        </div>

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
            className="f-range"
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
