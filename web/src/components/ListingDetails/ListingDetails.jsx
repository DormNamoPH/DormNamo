import { useEffect, useState } from "react";
import Icon from "../Icon/Icon.jsx";
import Avatar from "../Avatar/Avatar.jsx";
import Mosaic from "./Mosaic.jsx";
import PhotoViewer from "./PhotoViewer.jsx";
import { ratingScore } from "../../lib/filters.js";
import { shotsFor } from "../../lib/photos.js";
import { distanceText, formatPeso, hasPhone, refNo, reviewsText, telHref } from "../../lib/format.js";
import { startInterest } from "../../hooks/useInbox.js";
import { go } from "../../hooks/useRoute.js";
import Report from "../Report/Report.jsx";
import Nearby from "./Nearby.jsx";
import Reviews from "./Reviews.jsx";
import "./ListingDetails.css";

// A labelled block. The gold dash is the brand mark that starts every section. `soon` marks a
// part that is drawn but not built, so nobody taps it expecting it to work.
function Section({ label, children, soon = false }) {
  return (
    <section className="ld-sec">
      <h3 className="ld-sec-h">
        {label}
        {soon && <span className="ld-soon">Coming soon</span>}
      </h3>
      {children}
    </section>
  );
}

// Copies something and says so for a moment, then goes quiet again.
function useCopied() {
  const [copied, setCopied] = useState("");
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(""), 1600);
    return () => clearTimeout(timer);
  }, [copied]);
  async function copy(text, what) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(what);
    } catch {
      setCopied(""); // no clipboard permission: the text is on screen to read anyway
    }
  }
  return [copied, copy];
}

// Everything there is to say about one listing: the photos, the price, the one action, then a
// labelled section per question a student asks. One component, every dorm.
// `user`, `isMine` and `onAuth` are for messaging: only a place with a landowner on DormNamo
// (h.cm) can be messaged, and not by its own landowner.
export default function ListingDetails({ listing: h, saved, onToggleSave, user, isMine, onAuth, headingId = "ldTitle" }) {
  const [copied, copy] = useCopied();
  const [asking, setAsking] = useState(false);
  const [askError, setAskError] = useState("");

  // "I'm interested · Message": open (or reopen) the chat with the landowner, then go to it.
  // A guest signs in first; the button works once they are back.
  async function interested() {
    if (!user) return onAuth("signin");
    setAsking(true);
    setAskError("");
    try {
      const threadId = await startInterest(h.id);
      go(`#/messages/${threadId}`);
    } catch (err) {
      setAskError(err.message);
    } finally {
      setAsking(false);
    }
  }
  const [viewer, setViewer] = useState(null); // which photo the viewer opened on, or null
  const [reporting, setReporting] = useState(false);

  const shots = shotsFor(h);
  const phone = hasPhone(h);

  return (
    <div className="ld">
      <header className="ld-head">
        <div>
          <h2 id={headingId}>{h.n}</h2>
          <p className="ld-meta">{[h.t, h.addr || h.a, h.src && `From ${h.src}`].filter(Boolean).join(" · ")}</p>
        </div>
        <div className="ld-head-acts">
          <button className="ld-act-link" type="button" onClick={() => copy(location.href, "link")}>
            <Icon name="share" />
            {copied === "link" ? "Link copied" : "Share"}
          </button>
          {onToggleSave && (
            <button className="ld-act-link ld-save" type="button" aria-pressed={!!saved} onClick={onToggleSave}>
              <Icon name="heart" />
              {saved ? "Saved" : "Save"}
            </button>
          )}
        </div>
      </header>

      <Mosaic listing={h} shots={shots} onOpen={setViewer} />

      <div className="ld-cols">
        <div className="ld-left">
          {h.ds && <p className="ld-ds">{h.ds}</p>}

          <Section label="Amenities">
            {h.am?.length ? (
              <ul className="ld-ams">
                {h.am.map((a) => (
                  <li key={a}>{a}</li>
                ))}
              </ul>
            ) : (
              <p className="ld-none">Not published. Ask the owner what is included.</p>
            )}
          </Section>

          {/* A flat grid, so the two cards in a row are the same height and their bottom
              edges line up. Nested stacks did not line up. */}
          <div className="ld-grid">
            <Section label="Location">
              <p>{h.addr || h.a}</p>
              {/* "in a straight line" only makes sense when there is a number */}
              <p className="ld-none">
                {h.d == null ? distanceText(h) : `About ${distanceText(h)} in a straight line`}
                <sup>1</sup>
              </p>
              {h.map && (
                <a href={h.map} target="_blank" rel="noopener">
                  Open in Google Maps
                  <span className="visually-hidden"> (opens in a new tab)</span>
                </a>
              )}
            </Section>

            <Section label="Quality rating">
              {ratingScore(h) ? (
                <>
                  <p className="ld-stars">
                    <Icon name="star" className="star" />
                    <span aria-hidden="true">{h.r.toFixed(1)}</span>
                    <span className="ld-rc" aria-hidden="true">{`(${reviewsText(h.rc, "rating")})`}</span>
                    <span className="visually-hidden">{`Rated ${h.r.toFixed(1)} from ${reviewsText(h.rc, "Google review")}`}</span>
                  </p>
                  <p className="ld-none">{`Google ${h.r.toFixed(1)} from ${reviewsText(h.rc, "Google review")}. Stars rate the place overall, not the room.`}</p>
                </>
              ) : (
                <p className="ld-none">No Google rating.</p>
              )}
              {/* DormNamo's own, from verified tenants: its own line, never averaged with Google's */}
              <p className="ld-none">
                {h.tr
                  ? `Tenants on DormNamo: ${h.tr.avg.toFixed(1)} from ${h.tr.count} ${h.tr.count === 1 ? "review" : "reviews"}.`
                  : "No tenant reviews on DormNamo yet."}
              </p>
            </Section>

            <Section label="Contact">
              {phone ? (
                <p>
                  <a href={telHref(h.c)}>{h.c}</a>
                </p>
              ) : (
                <p className="ld-none">No phone listed. Try the Google Maps page.</p>
              )}
            </Section>

            {/* Students' hearts are counted on the server; nobody is ever shown who saved it */}
            <Section label="Saved by students">
              <p className="ld-saved">
                <Icon name="heart" />
                {h.sv
                  ? `${h.sv} ${h.sv === 1 ? "student has" : "students have"} saved this place`
                  : "No student has saved this place yet"}
              </p>
              <p className="ld-none">Saving shows popularity, never quality.</p>
            </Section>
          </div>

          {h.pin ? (
            // keyed by room, so a picked place and its route never carry over to the next room
            <Nearby key={h.id} h={h} />
          ) : (
          <Section label="Location and nearby places" soon>
            <div className="ld-map">
              <span className="ld-map-pin">
                <Icon name="pin" />
              </span>
              <p className="ld-map-h">Exact location not set yet</p>
              <p className="ld-none">
                This place has not been pinned on a map. Google Maps is the way to find it today.
              </p>
              {h.map && (
                <a className="btn btn-outline" href={h.map} target="_blank" rel="noopener">
                  Get directions
                  <span className="visually-hidden"> (opens in a new tab)</span>
                </a>
              )}
            </div>
          </Section>
          )}

          <Section label="Comments and tenant ratings">
            {/* keyed by room, so an open form never carries over to the next room */}
            <Reviews key={h.id} h={h} user={user} onAuth={onAuth} />
          </Section>
        </div>

        {/* The price and the one action follow the reader down the page, so the way to act is
            never more than a glance away. */}
        <aside className="ld-side">
          <div className="ld-card">
            {h.p != null ? (
              <p className="ld-rent">
                {formatPeso(h.p)}
                <small> a month</small>
              </p>
            ) : (
              <p className="ld-rent ld-rent-none">Rate on request</p>
            )}

            {/* who listed it: a face and a name to talk to, when a landowner on DormNamo did */}
            {h.ow && (
              <p className="ld-owner">
                <Avatar name={h.ow.name} image={h.ow.image} />
                <span>
                  Listed by <b>{h.ow.name}</b>
                </span>
              </p>
            )}

            {/* the room page's one main action, when there is someone on DormNamo to answer */}
            {h.cm &&
              (isMine ? (
                <p className="ld-card-note">This is your listing. Students' messages arrive in Messages.</p>
              ) : (
                <button type="button" className="btn btn-gold ld-call" disabled={asking} onClick={interested}>
                  <Icon name="message" />
                  {asking ? "Opening the chat…" : "I'm interested · Message"}
                </button>
              ))}
            {askError && (
              <p className="ld-card-err" role="alert">
                {askError}
              </p>
            )}

            {phone ? (
              <a className="btn btn-blue ld-call" href={telHref(h.c)}>
                <Icon name="phone" />
                Call owner
              </a>
            ) : (
              h.map && (
                <a className="btn btn-blue ld-call" href={h.map} target="_blank" rel="noopener">
                  Open in Google Maps
                  <span className="visually-hidden"> (opens in a new tab)</span>
                </a>
              )
            )}

            <p className="ld-card-note">
              {h.p != null
                ? "Confirm the rent with the owner before you pay anything."
                : "This owner has not published a rent. Ask before you visit."}
            </p>

            <p className="ld-ref">
              <span className="ld-ref-k">Ref. no.</span>
              <code>{refNo(h)}</code>
              <button
                className="ld-ref-cp"
                type="button"
                aria-label="Copy the reference number"
                onClick={() => copy(refNo(h), "ref")}
              >
                <Icon name={copied === "ref" ? "check" : "copy"} />
              </button>
              <span className="ld-ref-said" role="status">
                {copied === "ref" ? "Copied" : ""}
              </span>
            </p>

            {/* quiet on purpose: it is there when needed, never competing with the main action.
                A guest signs in first, so a report always has someone behind it. */}
            {!isMine && (
              <button
                type="button"
                className="ld-report"
                onClick={() => (user ? setReporting(true) : onAuth("signin"))}
              >
                <Icon name="flag" />
                Report this listing
              </button>
            )}
          </div>
        </aside>
      </div>

      <PhotoViewer listing={h} shots={shots} start={viewer} onClose={() => setViewer(null)} />
      <Report
        key={reporting ? "open" : "shut"}
        target={reporting ? { kind: "listing", id: h.id, name: h.n } : null}
        onClose={() => setReporting(false)}
      />
    </div>
  );
}
