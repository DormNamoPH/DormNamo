import Icon from "../Icon/Icon.jsx";
import { ratingScore } from "../../lib/filters.js";
import { distanceText, formatPeso, hasPhone, reviewsText } from "../../lib/format.js";
import { roomHref } from "../../hooks/useRoute.js";
import "./RoomCard.css";

// One room in the grid. `photo` is the example room picked by Rooms (see lib/photos.js),
// used only when the owner has not added a photo of their own.
// `why` is the taste neuron's reason for putting it up in "For you", or nothing.
export default function RoomCard({ listing: h, photo, saved, onToggleSave, why }) {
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
            alt={`Example of a student room, not a photo of ${h.n}: ${photo.alt}`}
            loading="lazy"
            decoding="async"
          />
        )}
        {/* an owner who names a source keeps it on the picture; an example room says it is
            one, so nobody takes it for this dorm */}
        {own ? (
          own.credit && <p className="ph-label">{own.credit}</p>
        ) : (
          <p className="ph-label">Example room · not this dorm</p>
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
        {why && (
          <p className="c-why">
            <Icon name="heart" />
            {why}
          </p>
        )}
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
          {/* a real link, so it can be opened in a new tab, copied, or shared */}
          <a className="btn btn-blue" href={roomHref(h)} aria-label={`View details: ${h.n}`}>
            View details
          </a>
        </div>
      </div>
    </li>
  );
}
