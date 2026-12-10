import { useEffect, useRef, useState } from "react";
import Icon from "../Icon/Icon.jsx";
import NamoSprite from "./NamoSprite.jsx";
import { useAsk, welcome } from "../../hooks/useAsk.js";
import { useNamoWalk } from "../../hooks/useNamoWalk.js";
import { roomHref } from "../../hooks/useRoute.js";
import { EXAMPLES, askResults, changesPrefs, chipsOf, failureText, needChoices, rankForYou, replyFor } from "../../lib/ask.js";
import { withDistances } from "../../lib/distance.js";
import { distanceText, formatPeso } from "../../lib/format.js";
import { learnTaste, tasteSentence, tasteSummary } from "../../lib/taste.js";
import { readPrefs, readTaste } from "../../hooks/useDiscover.js";
import "./Namo.css";

const FIRST_ROOMS = 4; // rooms shown per answer before "Show all"

// Namo, the room finder in the bottom-right corner of the home page. A student types what they
// need; the server turns it into filters (server/ask.js) and the rooms are picked here from the
// page's own listings (lib/ask.js). Namo's every sentence is a fixed template, never model text.
//
// `hidden` on other pages keeps the component mounted, so a student who opens a room and comes
// back finds the conversation still there. Closing the panel clears it.
//
// `liked` is the student's hearts: with Discover's preferences and hidden rooms they train the
// taste neuron (lib/taste.js), which orders Namo's answers like the Rooms grid's "For you".
// `name` is the student's first name, or "" for a guest.
export default function Namo({ listings, liked, name, hidden }) {
  const [open, setOpen] = useState(false);
  const [still, setStill] = useState(false); // pointer or focus on Namo: it stops walking
  const [text, setText] = useState("");
  const [hello, setHello] = useState(null); // Namo's first line, made as the panel opens
  const chat = useAsk({
    tasteLine: () => {
      const t = trainTaste(listings, liked);
      return t.n ? tasteSentence({ n: t.n, say: t.say, ...tasteSummary(t) }) : null;
    },
    canOffer: (f) => canOffer(listings, f),
    name,
  });
  const walk = useNamoWalk(!hidden && !open && !still);
  const launcher = useRef(null);
  const input = useRef(null);
  const log = useRef(null);

  useEffect(() => {
    if (open && !hidden) input.current?.focus();
  }, [open, hidden]);

  // Closing hands focus back to Namo. After the render, because on phones the launcher is
  // hidden while the panel is open and a hidden button cannot take focus.
  const wasOpen = useRef(false);
  useEffect(() => {
    if (wasOpen.current && !open) launcher.current?.focus();
    wasOpen.current = open;
  }, [open]);

  // keep the newest answer in view
  const count = chat.turns.length;
  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [count, chat.busy]);

  if (hidden) return null;

  function openPanel() {
    setHello(welcome(name));
    setOpen(true);
  }

  function close() {
    setOpen(false);
    chat.clear();
    setText("");
  }

  function ask(q) {
    if (chat.busy) return;
    setText("");
    chat.send(q);
    // an example button disappears once there is an answer; keep focus in the panel, on the box
    input.current?.focus();
  }

  function submit(e) {
    e.preventDefault();
    const q = text.trim();
    if (q.length >= 2) ask(q);
  }

  // Namo's face follows the newest answer
  const last = chat.turns.at(-1);
  let mood = "idle";
  if (chat.busy) mood = "think";
  else if (last?.error) mood = "none";
  else if (last?.talk) mood = last.talk.mood;
  else if (last?.filters) mood = replyFor(listings, last.filters, askResults(listings, last.filters)).mood;

  const walking = walk.pose === "stand" || walk.pose.startsWith("step");

  return (
    <>
      {open && (
        <section
          className="nm-panel"
          role="dialog"
          aria-labelledby="nm-title"
          onKeyDown={(e) => e.key === "Escape" && close()}
        >
          <header className="nm-head">
            <NamoSprite pose={mood} size={32} />
            <div className="nm-head-text">
              <h2 id="nm-title">Ask Namo</h2>
              <p>Your room-hunting buddy · real rooms only</p>
            </div>
            <button type="button" className="nm-x" aria-label="Close Namo" onClick={close}>
              <Icon name="close" />
            </button>
          </header>

          <div className="nm-log" ref={log} role="log">
            {!count && (
              <div className="nm-start">
                <p className="nm-say">{hello?.text}</p>
                <div className="nm-examples">
                  {hello?.fits && (
                    <button type="button" className="nm-fits" onClick={() => !chat.busy && chat.showFits("Show my best fits")}>
                      Show my best fits
                    </button>
                  )}
                  {EXAMPLES.map((q) => (
                    <button key={q} type="button" onClick={() => ask(q)}>
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {chat.turns.map((t) => (
              <Turn key={t.id} turn={t} listings={listings} liked={liked} chat={chat} last={t === chat.turns.at(-1)} />
            ))}
          </div>

          <form className="nm-form" onSubmit={submit}>
            <label className="visually-hidden" htmlFor="nm-q">
              What are you looking for?
            </label>
            <input
              id="nm-q"
              ref={input}
              value={text}
              maxLength={300}
              autoComplete="off"
              placeholder="Dorm for girls near IIT"
              onChange={(e) => setText(e.target.value)}
            />
            <button type="submit" className="nm-send" aria-label="Ask" disabled={chat.busy || text.trim().length < 2}>
              <Icon name="send" />
            </button>
          </form>
          <p className="nm-fine">
            Simple rules read your words first. Any they miss go to Groq, an AI service, without your name or account.{" "}
            <a href="#/privacy">Privacy</a>
          </p>
        </section>
      )}

      <button
        ref={launcher}
        type="button"
        className={open ? "nm-launch is-open" : "nm-launch"}
        aria-expanded={open}
        onClick={() => (open ? close() : openPanel())}
        onPointerEnter={() => setStill(true)}
        onPointerLeave={() => setStill(false)}
        onFocus={() => setStill(true)}
        onBlur={() => setStill(false)}
      >
        {/* the label is the button's name too; aria-expanded tells a screen reader it is open */}
        <span className="nm-label">Ask Namo</span>
        {/* Namo rests beside the label and paces out across its own patch of floor and back.
            The hook's x is how far it has gone; its walking poses face right, so the way back is flipped. */}
        <span className="nm-floor">
          <span className="nm-walker" style={{ transform: `translateX(${walk.x}px)` }}>
            <NamoSprite pose={open ? "idle" : walk.pose} size={52} flip={walking && walk.dir === 1} />
            <span className="nm-shadow" aria-hidden="true" />
          </span>
        </span>
      </button>
    </>
  );
}

// May this search be remembered? Only if it found rooms (saved, a search with none would leave
// Discover empty too) and saving it would change something.
function canOffer(listings, f) {
  return chipsOf(f).length > 0 && askResults(listings, f).length > 0 && changesPrefs(f, readPrefs());
}

// The taste neuron as Discover and the Rooms grid train it: hearts, hidden rooms and the saved
// preferences, with distances from the saved school.
function trainTaste(listings, liked) {
  const taste = readTaste();
  return learnTaste(withDistances(listings, taste.prefs.school), { liked, ...taste });
}

// One question and Namo's answer to it. `last`: only the newest turn offers buttons.
function Turn({ turn, listings, liked, chat, last }) {
  let answer;
  if (turn.error) answer = <p className="nm-say">{failureText(turn.error)}</p>;
  else if (turn.talk) {
    const t = turn.talk;
    const choices = last && !turn.done && t.choices;
    answer = (
      <div className="nm-answer">
        <p className="nm-say">{t.text}</p>
        {(choices || t.link || (turn.undo && last)) && (
          <div className="nm-offer">
            {choices &&
              choices.map((c) => (
                <button key={c.label} type="button" disabled={chat.busy} onClick={() => chat.choose(turn.id, c)}>
                  {c.label}
                </button>
              ))}
            {t.link && (
              <a className="nm-link" href={t.link.href}>
                {t.link.label}
              </a>
            )}
            {turn.undo && last && (
              <button type="button" disabled={chat.busy} onClick={() => chat.undo(turn.id)}>
                Undo
              </button>
            )}
          </div>
        )}
      </div>
    );
  }
  else if (turn.filters) answer = <Answer turn={turn} listings={listings} liked={liked} chat={chat} last={last} />;
  else
    answer = (
      <p className="nm-say nm-wait">
        <span className="visually-hidden">Namo is thinking</span>
        <span aria-hidden="true" className="nm-dots">
          <i />
          <i />
          <i />
        </span>
      </p>
    );

  return (
    <>
      <p className="nm-me">{turn.q}</p>
      {answer}
    </>
  );
}

// A search's answer. The neuron is trained once, when the answer first shows, so removing a chip
// or saving a preference never reorders rooms under the pointer.
function Answer({ turn, listings, liked, chat, last }) {
  const [opened, setOpened] = useState(false);
  const showAll = opened || turn.showAll; // "Show all", or "more" typed to Namo
  const [taste] = useState(() => trainTaste(listings, liked));
  const f = turn.filters;

  const results = askResults(listings, f);
  const reply = replyFor(listings, f, results);
  const chips = chipsOf(f);
  // no filters means Namo did not understand: show no rooms rather than all of them
  const { list: found, ranked, why } = rankForYou(chips.length ? results : [], f, taste);
  const shown = showAll ? found : found.slice(0, FIRST_ROOMS);
  const offer = last && turn.offer === "open" && canOffer(listings, f);
  // "spacious" -> "Show apartments": the nearest real filter for a need (lib/ask.js)
  const tries = last && !turn.done ? needChoices(f, readPrefs().school) : [];

  return (
    <div className="nm-answer">
      <p className="nm-say">
        {turn.lead && `${turn.lead} `}
        {turn.followUp && chips.length > 0 && "Adding that to your last search. "}
        {/* Nothing to search by and nothing of Namo's own to say: Groq's checked reply, if any */}
        {!chips.length && !f.needs?.length && turn.say ? turn.say : reply.text}
        {ranked && " Best fits for you first."}
        {/* Groq read some of the words (server/ask.js says so in `source`): said, quietly, every time */}
        {(turn.source === "model" || turn.source === "both") && (
          <span className="nm-groq" title="Some of your words were read by Groq, an AI service">
            groq
          </span>
        )}
      </p>
      {chips.length > 0 && (
        <ul className="nm-chips" aria-label="Filters Namo used">
          {chips.map((c) => (
            <li key={c.key}>
              <button type="button" aria-label={`Remove ${c.label}`} onClick={() => chat.removeChip(turn.id, c.key)}>
                {c.label}
                <Icon name="close" />
              </button>
            </li>
          ))}
        </ul>
      )}
      {shown.length > 0 && (
        <ul className="nm-rooms">
          {shown.map((h, i) => (
            <li key={h.id}>
              <a href={roomHref(h)}>
                <b>{h.n}</b>
                <span>
                  {h.t}
                  {h.a ? ` · ${h.a}` : ""}
                </span>
                <span className="nm-meta">
                  <span className="nm-price">{h.p == null ? "Rate on request" : `${formatPeso(h.p)} a month`}</span>
                  {" · "}
                  {distanceText(h)}
                  {h.d != null && " (straight line)"}
                </span>
                {i === 0 && why && <span className="nm-why">{why}</span>}
              </a>
            </li>
          ))}
        </ul>
      )}
      {found.length > shown.length && (
        <button type="button" className="nm-more" onClick={() => setOpened(true)}>
          Show all {found.length}
        </button>
      )}
      {tries.length > 0 && (
        <div className="nm-offer">
          {tries.map((c) => (
            <button key={c.label} type="button" disabled={chat.busy} onClick={() => chat.choose(turn.id, c)}>
              {c.label}
            </button>
          ))}
        </div>
      )}
      {offer && (
        <div className="nm-offer">
          <p>Want me to remember this for Discover?</p>
          <button type="button" className="nm-offer-yes" disabled={chat.busy} onClick={() => chat.remember(turn.id)}>
            Remember for Discover
          </button>
          <button type="button" disabled={chat.busy} onClick={() => chat.decline(turn.id)}>
            Not now
          </button>
        </div>
      )}
      {turn.left != null && turn.left <= 2 && (
        <p className="nm-left">{turn.left === 1 ? "1 question left today." : `${turn.left} questions left today.`}</p>
      )}
    </div>
  );
}
