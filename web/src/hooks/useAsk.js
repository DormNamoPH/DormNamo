import { useRef, useState } from "react";
import {
  FORGOT_TEXT,
  dropChip,
  filtersFromPrefs,
  guard,
  isBlank,
  isFollowUp,
  memoryIntent,
  memoryText,
  mergeFilters,
  prefsFrom,
  prefsWords,
  savedText,
  welcomeText,
} from "../lib/ask.js";
import { HELP_TEXT, aboutMe, frustrated, understand } from "../lib/talk.js";
import { NO_PREFS } from "../lib/match.js";
import { readPrefs, savePrefs } from "./useDiscover.js";

// The conversation with Namo. Each turn is the student's message and Namo's answer: a search
// (`filters`, from /api/ask or from the saved preferences) or one of Namo's own lines (`talk`,
// from lib/ask.js and lib/talk.js). The chat itself is kept in memory only and cleared when the
// panel closes. What lasts, in this browser: Discover's preferences, changed only when the student
// agrees or tells Namo about themselves (always said back, with Undo), and when Namo last saw them
// (`dn2:namo`), for "Welcome back".
// Contract: docs/api.md, "Ask Namo".

const MEMORY_KEY = "dn2:namo";

// nothing to search by: no filter and no need
const noFilters = (f) => !f.school && f.maxRent == null && !f.gender && !f.types.length && !f.amenities.length && f.withinKm == null && !f.needs?.length;

function readMemory() {
  try {
    return JSON.parse(localStorage.getItem(MEMORY_KEY)) ?? {};
  } catch {
    return {};
  }
}
function writeMemory(m) {
  try {
    if (m) localStorage.setItem(MEMORY_KEY, JSON.stringify(m));
    else localStorage.removeItem(MEMORY_KEY);
  } catch {
    // private mode or full storage: Namo just won't say "welcome back"
  }
}

// Namo's first line as the panel opens, and a note that it has now seen this student.
// `fits`: there are saved preferences, so "Show my best fits" makes sense.
export function welcome(name) {
  const back = !!readMemory().seen;
  writeMemory({ ...readMemory(), seen: Date.now() });
  const p = readPrefs();
  return { text: welcomeText(p, name, back), fits: back && !isBlank(p) };
}

// Namo "thinks" before it answers, as a person would: a quick reply to a long question reads as
// canned. Longer replies take a little longer, between 0.6 and 1.4 s.
const pause = (ms) => new Promise((done) => setTimeout(done, ms));
const thinkTime = (text) => Math.min(1400, 600 + text.length * 6);

// From Namo.jsx, which has the listings, hearts and name: `tasteLine()` is what the taste neuron
// has learned, in one sentence, or null; `canOffer(filters)` says whether a search may be
// remembered; `name` is the student's first name, or "" for a guest.
export function useAsk({ tasteLine, canOffer, name }) {
  // { id, q, filters, talk, followUp, error, left, offer, undo, showAll, done, source, say, lead }
  // talk: { mood, text, link?, choices?, pend? }; offer: "open" until the student saves the search
  // or says not now; undo: the preferences before a change, while Undo can still restore them;
  // done: the follow-up buttons were used; source: "rules", "model" or "both", from /api/ask;
  // say: Groq's own reply, already checked by the server, shown only when Namo has nothing to say;
  // lead: a line Namo says before the rooms ("Sorry, my bad!")
  const [turns, setTurns] = useState([]);
  const [busy, setBusy] = useState(false);
  const nextId = useRef(1);

  const update = (id, change) => setTurns((ts) => ts.map((t) => (t.id === id ? { ...t, ...change } : t)));

  // A turn answered by Namo's own line: shown with the thinking dots first, like any answer.
  async function say(q, talk, extra = {}) {
    const id = nextId.current++;
    setTurns((ts) => [...ts, { id, q, filters: null, talk: null, error: null, ...extra }]);
    setBusy(true);
    await pause(thinkTime(talk.text));
    update(id, { talk });
    setBusy(false);
  }

  // A search run here, from the page's listings: nothing is sent anywhere. `filters` default to
  // the saved preferences ("show my best fits"). A search like this offers to be remembered
  // like any other, unless it is the preferences themselves.
  async function searchHere(q, filters, lead = null) {
    const id = nextId.current++;
    setTurns((ts) => [...ts, { id, q, filters: null, talk: null, error: null, lead }]);
    setBusy(true);
    await pause(700);
    update(id, filters ? { filters, offer: "open" } : { filters: filtersFromPrefs(readPrefs()), offer: "none" });
    setBusy(false);
  }
  const showFits = (q) => searchHere(q, null);

  // Change the preferences and say so, with Undo. `why` is what Namo understood, in the student's
  // words; without it (a remembered search) Namo lists everything it now looks for.
  function change(q, patch, why, did) {
    const before = readPrefs();
    const next = { ...before, ...patch };
    if (JSON.stringify(next) === JSON.stringify(before)) {
      return say(q, { mood: "found", text: `${why ? `Got it, ${why}. ` : ""}That's already in your preferences, so we're good.` });
    }
    savePrefs(next);
    const text = why ? `Got it, ${why}. I've ${did}.` : savedText(next);
    return say(q, { mood: "found", text }, { undo: before });
  }

  // The newest turn, if it is a search whose offer to remember is still open.
  // Namo.jsx shows the buttons by the same rule (`canOffer`), so a typed "yes" saves exactly when a tap could.
  function openOffer() {
    const last = turns.at(-1);
    if (last?.filters && last.offer === "open" && canOffer(last.filters)) return last;
    return null;
  }

  function remember(id, q = "Remember this for Discover") {
    const turn = turns.find((t) => t.id === id);
    if (!turn?.filters) return;
    update(id, { offer: "saved" });
    change(q, prefsFrom(turn.filters, readPrefs()));
  }

  function decline(id, q = "Not now") {
    update(id, { offer: "declined" });
    say(q, { mood: "idle", text: "Okay, I won't remember it. Ask me anything else." });
  }

  // A follow-up button: a preference ("Up to ₱3,000", "1 km") or a search ("Show apartments")
  function choose(id, choice) {
    update(id, { done: true });
    if (choice.search) return searchHere(choice.label, choice.search);
    const before = readPrefs();
    const next = { ...before, ...choice.patch };
    savePrefs(next);
    say(choice.label, { mood: "found", text: `Done! Discover will now look for: ${prefsWords(next)}.` }, { undo: before });
  }

  // Clears the preferences and that Namo has met this student. Hearts and the neuron stay.
  function forget(q) {
    const before = readPrefs();
    savePrefs({ ...NO_PREFS, school: before.school }); // the school stays: Discover always needs one
    writeMemory(null);
    say(q, { mood: "idle", text: FORGOT_TEXT }, { undo: before });
  }

  function undo(id) {
    const turn = turns.find((t) => t.id === id);
    if (!turn?.undo) return;
    savePrefs(turn.undo);
    update(id, { undo: null });
    say("Undo", { mood: "found", text: "Undone. Your preferences are back as they were." });
  }

  // "more": open the full list of the newest search
  function more(q) {
    const last = turns.findLast((t) => t.filters);
    if (!last) return showFits(q);
    update(last.id, { showAll: true });
    return say(q, { mood: "found", text: "There you go, the full list is open above." });
  }

  async function send(q) {
    // 1. Memory: "what do you remember", "forget my preferences", and "yes" / "no" right after
    //    Namo offered something.
    const intent = memoryIntent(q);
    const offer = openOffer();
    const last = turns.at(-1);
    if (intent === "show") return say(q, { mood: "idle", text: memoryText(readPrefs(), tasteLine()) });
    if (intent === "forget") return forget(q);
    if (offer && intent === "yes") return remember(offer.id, q);
    if (offer && intent === "no") return decline(offer.id, q);
    if (last?.talk?.pend && intent === "yes") return showFits(q);
    if (last?.talk?.pend && intent === "no") return say(q, { mood: "idle", text: "No worries. I'm here when you need me." });

    // 2. A crisis, a safety worry or only insults: a careful fixed answer
    const careful = guard(q);
    if (careful) return say(q, careful);

    // 3. Something about the student ("I'm on a tight budget"): said back, and Discover adapts
    const me = aboutMe(q);
    if (me?.patch) return change(q, me.patch(readPrefs()), me.why, me.did);
    if (me?.ask) return say(q, { mood: "found", text: `Got it, ${me.why}. ${me.ask.text}`, choices: me.ask.choices });
    if (me?.note) return say(q, { mood: "idle", text: `Got it, ${me.why}. ${me.note}` });

    // 4. Small talk and questions about DormNamo
    const talk = understand(q, name);
    // Small talk again, but they are repeating themselves or shouting ("I SAID I WANT A GOOD
    // PLACE"): Namo read them wrong. Say sorry and show rooms instead of more small talk.
    // A real search, shouted or not, still searches below.
    const before = turns.findLast((t) => t.q);
    if (talk && before?.talk && frustrated(q, before.q)) return searchHere(q, null, "Sorry, my bad! Here's what fits you best.");
    if (talk?.act === "show") return showFits(q);
    if (talk?.act === "more") return more(q);
    if (talk?.act === "help") return say(q, { mood: "idle", text: HELP_TEXT });
    if (talk) return say(q, talk);
    if (intent === "yes" || intent === "no") {
      return say(q, { mood: "idle", text: "Tell me what you're looking for, like “dorm for girls near IIT”, and I'll find rooms." });
    }

    // 5. A room search: the server turns the words into filters
    const id = nextId.current++;
    setTurns((ts) => [...ts, { id, q, filters: null, talk: null, followUp: false, error: null, left: null }]);
    setBusy(true);
    const started = Date.now();
    try {
      const res = await fetch("/api/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ q }),
      });
      const data = await res.json().catch(() => ({}));
      // the server is often faster than a person would be; think for at least a moment
      await pause(Math.max(0, 700 - (Date.now() - started)));
      if (res.status === 429) update(id, { error: { limit: true, signedIn: !!data.signedIn } });
      else if (!res.ok) update(id, { error: { limit: false } });
      else if (data.intent === "best_for_me" && noFilters(data.filters)) {
        // "what's the best for me": the saved preferences, searched here and ranked by the neuron
        update(id, { filters: filtersFromPrefs(readPrefs()), offer: "none", source: data.source, left: data.left });
      } else {
        // A follow-up ("with aircon too") builds on the newest search before it, as it stands
        // now, chips removed included. Only the browser knows that search; the server never does.
        // An older search's offer closes: only the newest one can be remembered.
        setTurns((ts) => {
          const before = isFollowUp(q) ? ts.findLast((t) => t.id < id && t.filters) : null;
          const filters = before ? mergeFilters(before.filters, data.filters) : data.filters;
          return ts.map((t) => {
            if (t.id === id) return { ...t, filters, followUp: !!before, left: data.left, offer: "open", source: data.source, say: data.say };
            return t.offer === "open" ? { ...t, offer: "closed" } : t;
          });
        });
      }
    } catch {
      update(id, { error: { limit: false } });
    } finally {
      setBusy(false);
    }
  }

  // a removed chip changes only that turn, in the browser: no new question is asked
  function removeChip(id, key) {
    setTurns((ts) => ts.map((t) => (t.id === id ? { ...t, filters: dropChip(t.filters, key) } : t)));
  }

  return { turns, busy, send, showFits, removeChip, remember, decline, choose, undo, clear: () => setTurns([]) };
}
