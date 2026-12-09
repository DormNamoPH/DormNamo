import { useLayoutEffect, useRef } from "react";
import "./Privacy.css";

// The privacy notice, at #/privacy. Every line here must stay true to what the code does: when
// something changes what is stored or who can see it, change this page in the same commit.
// Written for students and landowners, not lawyers: what we keep, who sees it, how to get it removed.

// Where people send privacy requests. Fill this in before the site goes public: the Data Privacy
// Act expects a way to reach whoever runs the site.
// for now Ralph's own address; swap for a DormNamo project address once there is one
const CONTACT = "ralphmichaelsolistan@gmail.com";
const UPDATED = "9 December 2026";

export default function Privacy() {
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
        Privacy
      </h1>
      <p className="privacy-lead">
        What DormNamo keeps about you, who can see it, and how to have it removed. Last changed {UPDATED}.
      </p>

      <h2>What we keep</h2>
      <ul>
        <li>
          <b>Your account:</b> your name, email address and whether you are a student or a landowner. Your password is
          stored only as a hash, so nobody, us included, can read it.
        </li>
        <li>
          <b>Places landowners list:</b> what the form asks for, including the contact number and the pin on the map.
          A listed place, its number and its pin are public once an admin approves it.
        </li>
        <li>
          <b>Photos of places</b> are stored by Cloudinary, the photo service the site uses. Removing a photo deletes
          the file there too.
        </li>
        <li>
          <b>Messages</b> between students and landowners, offers, and the tenant group chats, including photos sent
          in them. Those photos are stored by Cloudinary too, but privately: Cloudinary shows one only through a link
          our server makes for the people in that chat.
        </li>
        <li>
          <b>Reviews</b> you write about a place you rented through DormNamo: your stars, your words and the date. They
          are public, shown with your first name only. The landowner can post one public reply. If an admin takes a review
          down after a report, it is kept but hidden, and only you can see it and why.
        </li>
        <li>
          <b>Saved rooms</b>, if you are signed in as a student: which places you saved, so they follow you to another
          device. A place shows only how many students saved it, never who.
        </li>
        <li>
          <b>Reports</b> you send about a listing, a chat or a review.
        </li>
        <li>
          <b>Blocks:</b> who you blocked, and when. Only you can see that you blocked someone; they only see that the
          chat is closed. Unblocking deletes it.
        </li>
        <li>
          <b>Suspensions:</b> if an admin suspends an account for breaking the rules, the reason and the date are kept
          with it, and the person is shown the reason when they try to sign in. Their listings are hidden, not deleted,
          until the suspension is lifted.
        </li>
        <li>
          <b>A sign-in cookie</b>, so the site knows it is you. There are no advertising or tracking cookies, and no
          analytics.
        </li>
      </ul>
      <p>
        If you are not signed in as a student, saved rooms (the hearts) never reach us: they are kept in your own
        browser, and clearing it clears them. When you sign in as a student, the hearts in that browser move to your
        account. Discover's
        preferences (school, budget, what you want) and the places you hid stay in your browser too, never
        reach us, and go when you clear it; a room you like there is saved like a heart. The
        places that came from Google Maps show what Google Maps shows publicly.
      </p>
      <p>
        Maps are drawn by OpenStreetMap. When a page shows a map, your browser fetches the map pictures from
        OpenStreetMap's servers, so they see your IP address, as any website you visit does. They are not told who you
        are on DormNamo.
      </p>
      <p>
        Nearby shops and services come from our own copy of OpenStreetMap, so looking at them sends nothing anywhere.
        A walking route is worked out by FOSSGIS, a non-profit that runs a free route service for OpenStreetMap. Our
        server asks them, not your browser, so they see only the two points on the map, never who asked. We keep the
        route, so the same walk is only asked for once.
      </p>

      <h2>Who can see your messages</h2>
      <ul>
        <li>A chat is shown only to the people in it. Other users see your name, never your email.</li>
        <li>
          A photo you send in a chat can be opened by anyone who has its link, and the link does not expire. The site
          gives the link only to the people in the chat, but one of them could pass it on, so send only photos you
          would be fine with them sharing.
        </li>
        <li>
          In a tenant group, the members see each other's names and messages. Someone who joins later sees the group
          from the day they joined, not before. The group is told who joined, never what anyone pays.
        </li>
        <li>
          An admin can read a chat only after someone in it reports it, and only to decide what to do about the
          report. No other chat is ever shown to an admin.
        </li>
        <li>A landowner is never told who reported their listing.</li>
        <li>
          If you block someone, neither of you can write in your direct chats and they cannot start a new one with you.
          Both of you can still read what was already said. Group chats are not affected.
        </li>
      </ul>
      <p>
        Messages are stored as written, not end-to-end encrypted. The site only shows them as described above, but
        whoever runs the server could technically read the database, so do not send passwords, bank details or ID
        numbers in a chat.
      </p>

      <h2>How long we keep it</h2>
      <p>
        Until you ask us to remove it. A landowner can delete a listing at any time, which also deletes its photos, its reviews
        and every chat about it, for the students in those chats too. Removing your account removes your listings and their photos, the messages
        and chat photos you sent, your reviews, your saved rooms, your blocks and the reports you made. The photo files at Cloudinary go at our next clean-up,
        which removes any file no listing or message uses.
      </p>

      <h2>Your rights</h2>
      <p>
        Under the Data Privacy Act of 2012 (Republic Act 10173) you can ask to see what we hold about you, have it
        corrected, or have it deleted. If you think we have mishandled your data, you can also complain to the
        National Privacy Commission.
      </p>
      <p className="privacy-contact">
        {CONTACT ? (
          <>
            To ask, write to <a href={`mailto:${CONTACT}`}>{CONTACT}</a>.
          </>
        ) : (
          "A contact address for these requests will be added here before the site opens to the public."
        )}
      </p>
    </article>
  );
}
