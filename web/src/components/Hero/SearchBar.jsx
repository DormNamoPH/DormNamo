import Dropdown from "../Dropdown/Dropdown.jsx";
import Icon from "../Icon/Icon.jsx";
import { SCHOOLS } from "../../data/houses.js";
import { BUDGETS } from "../../lib/filters.js";
import { formatPeso } from "../../lib/format.js";

// Turns ["MSU-IIT"] into dropdown options, with an "Any ..." first row whose value is "".
const withAny = (any, values) => [{ value: "", label: any }, ...values.map((v) => ({ value: v, label: v }))];

const BUDGET_OPTIONS = [
  { value: "", label: "Any budget" },
  ...BUDGETS.map((b) => ({ value: String(b), label: `Up to ${formatPeso(b)}` })),
];

// The hero search. Picking values only changes `search`; nothing filters until Search is pressed.
export default function SearchBar({ search, onChange, onSubmit, roomTypes }) {
  function handleSubmit(e) {
    e.preventDefault(); // stay on the page: no real form submission
    onSubmit();
  }

  return (
    <form className="search" aria-label="Search rooms" onSubmit={handleSubmit}>
      <Dropdown
        id="qNear"
        labelId="plNear"
        className="field"
        options={withAny("Any school", SCHOOLS)}
        value={search.near}
        onChange={(near) => onChange({ ...search, near })}
      >
        <span className="pl" id="plNear">
          Where
        </span>
      </Dropdown>
      <span className="sep" aria-hidden="true"></span>
      <Dropdown
        id="qBudget"
        labelId="plBudget"
        className="field"
        options={BUDGET_OPTIONS}
        value={search.budget}
        onChange={(budget) => onChange({ ...search, budget })}
      >
        <span className="pl" id="plBudget">
          Budget
        </span>
      </Dropdown>
      <span className="sep" aria-hidden="true"></span>
      <Dropdown
        id="qType"
        labelId="plType"
        className="field"
        options={withAny("Any type", roomTypes)}
        value={search.type}
        onChange={(type) => onChange({ ...search, type })}
      >
        <span className="pl" id="plType">
          Room type
        </span>
      </Dropdown>
      {/* on desktop just the icon in a gold circle; the word stays for screen readers and phones */}
      <button className="btn btn-gold search-go" type="submit">
        <Icon name="search" />
        <span className="search-go-text">Search</span>
      </button>
    </form>
  );
}
