import "./OwnerBand.css";

// `onList()` does the right thing for whoever is reading: sign up, or open "My listings".
// An owner already lists, so asking them "Own a place?" next to "My listings" reads as a mismatch.
export default function OwnerBand({ onList, label, isOwner }) {
  return (
    <section className="owners" id="owners" aria-labelledby="owners-title">
      <div className="wrap">
        <h2 id="owners-title">{isOwner ? "Your places near campus" : "Own a place near campus?"}</h2>
        <p>
          {isOwner
            ? "Add another place, or keep rent and photos up to date so students can compare."
            : "List it free. Students find you by distance, not by luck."}
        </p>
        <button className="owners-go" type="button" onClick={onList}>
          {label}
        </button>
      </div>
    </section>
  );
}
