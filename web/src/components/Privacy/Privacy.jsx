import { useLayoutEffect, useRef } from "react";
import "./Privacy.css";

// The privacy notice, at #/privacy. Every line here must stay true to what the code does: when
// something changes what is stored or who can see it, change this page in the same commit.
// Written for students and landowners, not lawyers: what we keep, who sees it, how to get it removed.

// Where people send privacy requests. Fill this in before the site goes public: the Data Privacy
// Act expects a way to reach whoever runs the site.
// for now Ralph's own address; swap for a DormNamo project address once there is one
const CONTACT = "ralphmichaelsolistan@gmail.com";
const UPDATED = "10 December 2026";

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
          <b>Your account:</b> you sign in with your Google account, and DormNamo has no passwords of its
          own. Google tells us your name, your email address, that Google has checked it, and the address of your
          Google photo. We keep those, and whether you are a student or a landowner, which you choose once when you
          first sign in. We never see your Google password. Google also gives us keys that could read your Google
          profile; we never use them, and we store them encrypted. Google knows you signed in to DormNamo, as with any
          site you sign in to with Google.
        </li>
        <li>
          <b>Your display name and profile picture:</b> the name starts as the one Google has and you can change it.
          The picture is your Google photo, one you upload (stored by Cloudinary), or none, in which case your first
          letter shows. The people you chat with see both. If you are a landowner, everyone sees them on your
          listings. Reviews still show only your first name, with no picture. A Google photo is loaded from Google, so
          Google sees the IP address of whoever views it; remove it or upload your own if you prefer. Removing or
          replacing an uploaded picture deletes the file.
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
        preferences (school, budget, what you want), whether you set them in Discover or told Namo to remember a
        search, and the places you hid stay in your browser too, never
        reach us, and go when you clear it; a room you like there is saved like a heart. The
        places that came from Google Maps show what Google Maps shows publicly.
      </p>
      <p>
        The "For you" order, in Discover, in the Rooms list and in Namo's answers, is learned by a small neural network that runs in your
        browser. It learns only from your own hearts, the rooms you hid and your Discover preferences, and what it
        learns is never sent to us, to Groq or to anyone else. It always says why it put a room first, and "Forget what
        I like" makes it start over without removing your saved rooms. It does not watch which rooms you open or how
        long you look.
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
      <p>
        Namo, the helper in the corner of the home page, answers small talk and questions about DormNamo in your
        browser, so those never leave your page. So do messages that need a careful answer rather than a search (if
        you are in crisis, feel unsafe, or are only being rude), what you tell Namo about yourself ("I'm on a tight
        budget", "I have online classes"), and anything about what Namo remembers: "remember this", "what do you
        remember" and "forget my preferences". What Namo remembers is your Discover preferences, kept in your
        browser as above: it changes them only when you tap "Remember" or tell it something about yourself, and it
        always says what it changed, with Undo. It also notes, in your browser, when it last saw you, so it can say
        welcome back. "Forget my preferences" clears both. Anything else you ask goes to our server, where simple rules read it. Words the rules cannot read are sent on to Groq, an AI service, which turns them into filters and
        may write a short reply. Our server checks that reply before you see it and drops it if it states a
        price, a number, a distance, a room's name or what a place offers, so the facts you see always come
        from the listings. Groq gets
        the question's text and nothing else: not your name, your account, your other questions or anything you saved.
        Groq does not keep it and does not train on it. We do not store your questions either; we only count how many
        were asked today, by account, or by IP address for guests, so no one can use up the service, and that count
        is gone at midnight. The conversation itself lives only in your open page and goes when you close Namo.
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
        Until you ask us to remove it, except photos sent in a chat: we delete those once the chat has had no new
        message for 6 months, and the chat then shows "Photo expired". A landowner can delete a listing at any time, which also deletes its photos, its reviews
        and every chat about it, for the students in those chats too. Removing your account removes your listings and their photos, the messages
        and chat photos you sent, your reviews, your saved rooms, your profile picture, your blocks and the reports you made. The photo files at Cloudinary go at our next clean-up,
        which removes any file no listing, message or account uses.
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
