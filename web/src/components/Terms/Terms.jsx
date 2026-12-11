import { useLayoutEffect, useRef } from "react";
import { CONTACT, OPERATOR, TERMS_UPDATED } from "../../lib/legal.js";
// the same one readable column as the privacy notice, so the two legal pages look alike
import "../Privacy/Privacy.css";

// The terms of service, at #/terms. Plain words for students and landowners, like the privacy
// notice. Like that page it must stay true to the code: what DormNamo does (approval, reports,
// suspensions, reviews only after an agreed deal) is described here as the site really does it.

export default function Terms() {
  const title = useRef(null);

  // starts at the top with its heading focused, like every other page (no lurch, before paint)
  useLayoutEffect(() => {
    scrollTo({ top: 0, behavior: "instant" });
    title.current?.focus({ preventScroll: true });
  }, []);

  return (
    <article className="privacy wrap">
      <p className="privacy-back">
        <a href="#/">Back to rooms</a>
      </p>
      <h1 ref={title} tabIndex={-1}>
        Terms
      </h1>
      <p className="privacy-lead">
        The rules for using DormNamo. By signing in you agree to them. Last changed {TERMS_UPDATED}.
      </p>

      <h2>What DormNamo is</h2>
      <p>
        DormNamo is a free site, run by {OPERATOR} in Iligan City, that helps students find rooms near their school and
        helps landowners list them. It only puts the two of you in touch. DormNamo is not a landlord, an agent or a
        broker: it does not own, inspect or manage any place, takes no money and no commission, and is not part of any
        rental you agree. That deal is between you and the other person.
      </p>

      <h2>Your account</h2>
      <ul>
        <li>You sign in with your own Google account. One account per person, and only you use it.</li>
        <li>
          Use a display name that is yours, not someone else's. You choose once whether you are a student or a
          landowner.
        </li>
        <li>If you are under 18, use DormNamo with the permission of a parent or guardian.</li>
      </ul>

      <h2>If you list a place</h2>
      <ul>
        <li>List only places you own or are allowed to rent out, and get any permits the law asks of you.</li>
        <li>
          Keep what you write true and current: the rent, the rooms, who may stay, what is included and your contact
          number. If you do not want to publish the rent, leave it out; never post a rent you will not honour. Update or
          remove a listing when it changes or is no longer available.
        </li>
        <li>Post only photos of the place itself, that you took or have the right to use.</li>
        <li>
          An admin checks a listing before the public sees it, and may send it back with a reason or take it down
          later.
        </li>
        <li>
          What you post stays yours. You let DormNamo store it, resize photos and show it on the site for as long as it
          is listed.
        </li>
      </ul>

      <h2>If you are looking for a room</h2>
      <ul>
        <li>
          Listings come from landowners and public sources, and can be wrong or out of date. Distances are measured in a
          straight line from campus, not along roads. Google ratings come from Google Maps, not from DormNamo. Namo is an automated helper and
          can misunderstand you.
        </li>
        <li>
          Visit the place and meet the landowner before you pay anything. Never send a deposit for a room you have not
          seen.
        </li>
        <li>
          An offer accepted in a chat is a record of what you and the landowner agreed. DormNamo does not hold money
          and cannot make either of you keep to it.
        </li>
      </ul>

      <h2>Reviews</h2>
      <p>
        Only a student who agreed a deal on a place through DormNamo can review it. Write about your own stay, honestly.
        No reviews in exchange for money or a discount, and no reviews of your own place. The landowner can post one
        public reply.
      </p>

      <h2>Not allowed</h2>
      <ul>
        <li>Harassment, threats, or hate against anyone, in chats, listings or reviews.</li>
        <li>Scams: fake listings, asking for money for a place you cannot rent, or pretending to be someone else.</li>
        <li>Advertising or spam in chats, listings or reviews.</li>
        <li>
          Posting someone else's personal details, or passing on photos and messages from a chat to shame or harm the
          people in it.
        </li>
        <li>
          Copying the site's listings in bulk with a program, trying to get into other people's accounts, or anything
          meant to break or overload the site.
        </li>
      </ul>

      <h2>Reports and suspensions</h2>
      <p>
        Anyone can report a listing, a chat or a review. An admin reads what was reported and may hide a listing or
        review, or suspend an account. A suspended person is signed out, is shown the reason when they try to sign in,
        and their listings are hidden while the suspension lasts. If you think a decision was wrong, write to us. You
        can also block anyone in a chat yourself. What an admin can see is set out in the{" "}
        <a href="#/privacy">privacy notice</a>.
      </p>

      <h2>No guarantees</h2>
      <p>
        DormNamo is offered as it is, by a student, for free. It may be down, slow or wrong at times. We do not
        guarantee that a place is available, safe or as described, or that a landowner or tenant will keep to a deal.
        As far as the law allows, DormNamo is not responsible for losses that come from a rental, a payment or a
        meeting arranged through the site. Nothing here takes away rights you have under Philippine law that cannot be
        given up.
      </p>

      <h2>Leaving, and changes</h2>
      <p>
        You can stop using DormNamo at any time and ask us to delete your account (see the privacy notice). We may
        suspend an account that breaks these terms. If these terms change in a way that matters, the site will say so
        before the change applies, and the date at the top will change. If DormNamo ever closes, we will give notice
        where we can.
      </p>

      <h2>Law</h2>
      <p>These terms follow the laws of the Philippines, and disputes go to the courts of Iligan City.</p>

      <p className="privacy-contact">
        Questions about these terms: <a href={`mailto:${CONTACT}`}>{CONTACT}</a>.
      </p>
    </article>
  );
}
