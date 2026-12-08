import "./OwnerBand.css";

// `onList()` does the right thing for whoever is reading: sign up, or open "My listings".
export default function OwnerBand({ onList, label }) {
  return (
    <section className="owners" id="owners" aria-labelledby="owners-title">
      <div className="wrap">
        <h2 id="owners-title">Own a place near campus?</h2>
        <p>List it free. Students find you by distance, not by luck.</p>
        <button className="owners-go" type="button" onClick={onList}>
          {label}
        </button>
      </div>
    </section>
  );
}
