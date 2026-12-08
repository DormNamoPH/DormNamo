import Icon from "../Icon/Icon.jsx";
import { ratingScore } from "../../lib/filters.js";
import { distanceText, formatPeso, hasPhone, reviewsText } from "../../lib/format.js";
import "./RoomCard.css";

// One room in the grid. `photo` is the area photo picked by Rooms (see lib/photos.js),
// used only when the owner has not added a photo of their own.
export default function RoomCard({ listing: h, photo, saved, onToggleSave, onOpen }) {
  const rating = h.r?.toFixed(1);
  const own = h.ph?.[0]; // the owner's cover photo, if there is one

  return (
    <li className="card">
      <div className="ph">
        {own ? (
          <img src={own.url} width={own.width} height={own.height} alt={`${h.n}, photo from the owner`} loading="lazy" decoding="async" />
        ) : (
          <img
            src={photo.src}
            width={photo.width}
            height={photo.height}
            alt={`Area near ${h.n}: ${photo.alt}`}
            loading="lazy"
            decoding="async"
          />
        )}
        {/* the credit stays visible: CC BY-SA requires it on the area photos, and an owner
            who names a source keeps that source on the picture */}
        {own ? (
          own.credit && <p className="ph-label">{own.credit}</p>
        ) : (
          <p className="ph-label">
            {"Area photo · "}
            <a href={photo.page} target="_blank" rel="noopener">
              {`© ${photo.credit}`}
              <span className="visually-hidden"> on Wikimedia Commons (opens in a new tab)</span>
            </a>
            {`, ${photo.license}`}
          </p>
        )}
        <button className="heart" type="button" aria-label={`Save ${h.n}`} aria-pressed={saved} onClick={onToggleSave}>
          <Icon name="heart" />
        </button>
      </div>

      <div className="cb">
        <div className="c-head">
          <h3>{h.n}</h3>
          {ratingScore(h) > 0 && (
            <p className="rate">
              <Icon name="star" className="star" />
              <span aria-hidden="true">{rating}</span>
              <span className="rc" aria-hidden="true">{`(${h.rc})`}</span>
              <span className="visually-hidden">{`Rated ${rating} from ${reviewsText(h.rc)}`}</span>
            </p>
          )}
        </div>
        <p className="c-meta">{`${h.t} · ${h.a}`}</p>
        <p className="c-dist">
          <Icon name="pin" />
          {distanceText(h)}
          <sup>1</sup>
        </p>
        {/* never invent rent: no published rent, no number */}
        {h.p != null ? (
          <p className="price">
            {formatPeso(h.p)}
            <small>/month</small>
          </p>
        ) : (
          <p className="price np">Rate on request</p>
        )}
        <div className="c-foot">
          {hasPhone(h) && (
            <span className="c-phone">
              <Icon name="phone" />
              Phone listed
            </span>
          )}
          <button className="btn btn-blue" type="button" aria-label={`View details: ${h.n}`} onClick={(e) => onOpen(h, e.currentTarget)}>
            View details
          </button>
        </div>
      </div>
    </li>
  );
}
