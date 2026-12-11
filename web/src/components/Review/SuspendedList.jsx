import Skeleton from "../Skeleton/Skeleton.jsx";
// The admin's list of suspended accounts, inside the Review dialog. Lifting one lets the person
// sign in again and puts their published listings back on the site. `reports` is useReports();
// `onLifted` refreshes the public grid.

const ROLE = { owner: "Landowner", student: "Student" };
const when = new Intl.DateTimeFormat("en-PH", { month: "short", day: "numeric", year: "numeric" });

export default function SuspendedList({ reports, onLifted, onError }) {
  async function lift(person) {
    onError("");
    try {
      await reports.lift(person);
      onLifted();
    } catch (err) {
      onError(err.message);
    }
  }

  if (!reports.ready) return <Skeleton kind="cards" rows={2} label="Loading suspended accounts" />;
  if (reports.suspended.length === 0) return <p className="rev-empty">Nobody is suspended.</p>;

  return (
    <ul className="rev-list">
      {reports.suspended.map((p) => {
        const busy = reports.busyId === p.id;
        return (
          <li key={p.id}>
            <div className="rev-head">
              <h3>{p.name}</h3>
              <span className="rev-id">{ROLE[p.role] ?? p.role}</span>
            </div>
            <p className="rev-meta">
              Suspended {when.format(new Date(p.at))}
              {p.by && ` by ${p.by}`}
              {p.hiddenListings > 0 && ` · ${p.hiddenListings} listing${p.hiddenListings === 1 ? "" : "s"} off the site`}
            </p>
            <p className="rev-desc">“{p.reason}”</p>
            <div className="rev-actions">
              <button type="button" className="rev-cancel" disabled={busy} onClick={() => lift(p)}>
                {busy ? "Lifting…" : "Lift suspension"}
                <span className="visually-hidden">{` for ${p.name}`}</span>
              </button>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
