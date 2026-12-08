import { useEffect, useRef } from "react";
import Icon from "../Icon/Icon.jsx";
import { ratingScore } from "../../lib/filters.js";
import { distanceText, formatPeso, hasPhone, reviewsText, telHref } from "../../lib/format.js";
import "./DetailsDialog.css";

function Fact({ label, children }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}

// A native <dialog>: the browser traps focus inside and closes it on Escape. A click on the
// backdrop or Close closes it too, and focus goes back to the button that opened it (`opener`).
export default function DetailsDialog({ listing: h, opener, onClose }) {
  const dialogRef = useRef(null);
  const bodyRef = useRef(null);

  useEffect(() => {
    if (h && !dialogRef.current.open) {
      dialogRef.current.showModal();
      bodyRef.current.scrollTop = 0;
    }
  }, [h]);

  const close = () => dialogRef.current.close();

  function handleClose() {
    onClose();
    if (opener?.isConnected) opener.focus();
  }

  // a click on the backdrop lands on the <dialog> itself, never on its contents
  function handleClick(e) {
    if (e.target === dialogRef.current) close();
  }

  return (
    <dialog className="dlg" ref={dialogRef} aria-labelledby="dlgTitle" onClose={handleClose} onClick={handleClick}>
      <button className="dlg-x" type="button" aria-label="Close" onClick={close}>
        <Icon name="close" />
      </button>
      <div className="dlg-body" ref={bodyRef}>
        {h && (
          <>
            <div className="dlg-top">
              <p className="dlg-kick">{`${h.t} · ${h.a}`}</p>
              <h2 id="dlgTitle">{h.n}</h2>
              {h.ds && <p className="dlg-ds">{h.ds}</p>}
            </div>

            {/* the owner's own photos. A listing without any shows none here: the stock
                area photo on the card is about the area, not this room. */}
            {h.ph?.length > 0 && (
              <ul className="dlg-shots">
                {h.ph.map((p) => (
                  <li key={p.id}>
                    <img src={p.url} alt={`${h.n}, photo from the owner`} width={p.width} height={p.height} loading="lazy" />
                    {p.credit && <p className="dlg-shot-credit">{p.credit}</p>}
                  </li>
                ))}
              </ul>
            )}

            <dl className="dlg-facts">
              <Fact label="Rent">
                {h.p != null ? (
                  <span className="dlg-rent">
                    {formatPeso(h.p)}
                    <small> a month</small>
                  </span>
                ) : (
                  <span className="dlg-none">Ask the owner for rent</span>
                )}
              </Fact>
              {/* "in a straight line" only makes sense when there is a number */}
              <Fact label="Distance">{h.d == null ? distanceText(h) : `${distanceText(h)} in a straight line`}</Fact>
              <Fact label="Rating">
                {ratingScore(h) ? `${h.r.toFixed(1)} from ${reviewsText(h.rc, "Google review")}` : "No ratings yet"}
              </Fact>
              <Fact label="Amenities">
                {h.am?.length ? (
                  <ul className="dlg-ams">
                    {h.am.map((a) => (
                      <li key={a}>{a}</li>
                    ))}
                  </ul>
                ) : (
                  <span className="dlg-none">Amenities not published</span>
                )}
              </Fact>
              <Fact label="Contact">
                {hasPhone(h) ? <a href={telHref(h.c)}>{h.c}</a> : <span className="dlg-none">No phone listed</span>}
              </Fact>
            </dl>

            <div className="dlg-acts">
              {h.map && (
                <a className="dlg-map" href={h.map} target="_blank" rel="noopener">
                  See it on Google Maps
                  <span className="visually-hidden"> (opens in a new tab)</span>
                </a>
              )}
              <button className="btn btn-outline" type="button" onClick={close}>
                Close
              </button>
            </div>
          </>
        )}
      </div>
    </dialog>
  );
}
