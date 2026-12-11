// ask.js - what Namo does with the filters /api/ask sends back. Pure functions, no React.
//
// The server only turns words into filters. The rooms are picked here, from the listings the
// page already has, with the same rules as the Rooms grid (lib/filters.js): no published rent
// is left out once a budget is set, and distances are straight lines. Every sentence Namo says
// is one of the templates below, so nothing a model writes ever reaches the page.

import { distanceLabel, filterAndSort } from "./filters.js";
import { NO_PREFS, factsOf } from "./match.js";
import { formatPeso } from "./format.js";
import { withDistances } from "./distance.js";
import { blend, tasteReason } from "./taste.js";

const SORT_LABEL = { pa: "Cheapest first", ds: "Nearest first" };

// The rooms that fit, best first. `raw` is the page's listings before distances are measured,
// because a school in the filters changes what every distance is measured from.
export function askResults(raw, f) {
  const listings = withDistances(raw, f.school ?? "");
  const base = filterAndSort(listings, {
    q: "",
    near: f.school ?? "",
    within: f.withinKm,
    max: f.maxRent,
    types: f.types,
    am: [],
    sort: f.sort,
  });
  // Who it is for and amenities hide a place only when its own words say it does not fit.
  // Unknown is not "no": most places publish little, and the reply says how many are confirmed.
  const kept = base.filter((h) => {
    const facts = factsOf(h);
    if (f.gender && facts.gender && !facts.gender.includes(f.gender)) return false;
    return f.amenities.every((a) => facts.has(a) !== false);
  });
  const confirmed = (h) => confirmedFacts(h, f);
  // confirmed places first, otherwise the order filterAndSort chose
  return kept
    .map((h, i) => ({ h, i, n: confirmed(h) }))
    .sort((a, b) => b.n - a.n || a.i - b.i)
    .map((x) => x.h);
}

function confirmedFacts(h, f) {
  const facts = factsOf(h);
  return f.amenities.filter((a) => facts.has(a) === true).length + (f.gender && facts.gender ? 1 : 0);
}

// The filters as chips the student can remove, each with a key for dropChip.
export function chipsOf(f) {
  const chips = [];
  if (f.school) chips.push({ key: "school", label: `Near ${f.school}` });
  if (f.maxRent != null) chips.push({ key: "maxRent", label: `Up to ${formatPeso(f.maxRent)}` });
  if (f.gender) chips.push({ key: "gender", label: f.gender === "female" ? "For female students" : "For male students" });
  for (const t of f.types) chips.push({ key: `type:${t}`, label: t });
  for (const a of f.amenities) chips.push({ key: `am:${a}`, label: a });
  if (f.withinKm != null) chips.push({ key: "withinKm", label: `Within ${distanceLabel(f.withinKm)}` });
  if (SORT_LABEL[f.sort]) chips.push({ key: "sort", label: SORT_LABEL[f.sort] });
  return chips;
}

export function dropChip(f, key) {
  if (key.startsWith("type:")) return { ...f, types: f.types.filter((t) => `type:${t}` !== key) };
  if (key.startsWith("am:")) return { ...f, amenities: f.amenities.filter((a) => `am:${a}` !== key) };
  if (key === "sort") return { ...f, sort: "rec" };
  return { ...f, [key]: null };
}

const rooms = (n) => (n === 1 ? "1 room" : `${n} rooms`);

// What a student wants that no listing records yet (`needs`, read by server/askRules.js or the
// model): Namo says so honestly instead of "I'm not sure what you mean", and, where there is
// one, offers the nearest real filter as a button. Keep the keys in step with NEEDS there.
const NEED_TEXT = {
  space: "Listings don't record room size yet. Apartments usually give you the most space; dorm rooms are often shared.",
  private: "For your own space, apartments are the most private. Dorm rooms are usually shared, and bed-spaces always are.",
  quiet: "No listing says how quiet it is yet, so ask a current tenant, ideally when you visit at night.",
  clean: "Cleanliness isn't in the listings yet. Check the CR and the kitchen when you visit, and read tenant reviews on the room page.",
  safe: "No listing can promise safety. Check the locks and lighting, ask if a caretaker lives on site, and read tenant reviews on the room page.",
  kitchen: "Kitchens aren't in the listings yet, so ask the owner if you can cook.",
  curfew: "Curfews aren't in the listings yet. Ask the owner before you commit; some places lock up early.",
  visitors: "Visitor rules aren't in the listings yet, so ask the owner.",
  parking: "Parking isn't in the listings yet, so ask the owner if there's space for a motorcycle or car.",
  laundry: "Laundry isn't in the listings yet. Ask the owner, and look for laundry shops on the room page's map.",
  pets: "Pet rules aren't in the listings yet, so ask the owner before you bring one.",
  food: "Every room page lists the eateries and shops nearby. Open a room and look under Nearby.",
  transport: "Jeepney routes aren't in DormNamo yet. Each room page shows the straight-line distance and a walking route to campus.",
};
// the nearest real filter for a need, as a button that searches here
const NEED_TRY = {
  space: { label: "Show apartments", change: { types: ["Apartment"] } },
  private: { label: "Show apartments", change: { types: ["Apartment"] } },
};

export const needsText = (f) => (f.needs ?? []).map((n) => NEED_TEXT[n]).filter(Boolean).join(" ");

// Buttons for the needs: each a search of the same filters with the nearest real one added.
// `school` fills in when the question named none, so the search has somewhere to measure from.
export function needChoices(f, school) {
  const seen = new Set();
  const out = [];
  for (const n of f.needs ?? []) {
    const t = NEED_TRY[n];
    if (!t || seen.has(t.label)) continue;
    seen.add(t.label);
    if (Object.entries(t.change).every(([k, v]) => JSON.stringify(f[k]) === JSON.stringify(v))) continue; // already so
    out.push({ label: t.label, search: { ...f, school: f.school ?? school, ...t.change, needs: [] } });
  }
  return out;
}

// Namo's answer: { text, mood }. `mood` picks Namo's face (lib/namo.js).
export function replyFor(raw, f, results) {
  const chips = chipsOf(f);
  // understood, but nothing it could search by: the honest answer, not "I'm not sure"
  if (!chips.length && f.needs?.length) return { mood: "idle", text: `Got it. ${needsText(f)}` };
  if (!chips.length) {
    return {
      mood: "none",
      text: "I'm not sure what you mean. I'm best at finding rooms: tell me a school, a budget, a room type or a must-have like Wi-Fi, for example “dorm for girls near IIT”.",
    };
  }

  const n = results.length;
  if (!n) {
    // name the one filter that brings back the most rooms, as the Rooms grid does
    let best = null;
    for (const c of chips) {
      const back = askResults(raw, dropChip(f, c.key)).length;
      if (back && (!best || back > best.back)) best = { back, label: c.label };
    }
    let text = "No room matches all of that yet.";
    if (best) text += ` Remove “${best.label}” and ${rooms(best.back)} come back.`;
    if (f.maxRent != null) text += " Most owners here don't post their rent online, so a budget hides them.";
    if (f.needs?.length) text += ` ${needsText(f)}`;
    return { mood: "none", text };
  }

  // Say how much of it is confirmed, so "Wi-Fi" never reads as a promise.
  const notes = [];
  for (const a of f.amenities) {
    const yes = results.filter((h) => factsOf(h).has(a) === true).length;
    if (yes < n) notes.push(yes ? `${a} is confirmed at ${yes} of them; ask the owner about the rest.` : `None of them lists ${a} yet, so ask the owner.`);
  }
  if (f.gender) {
    const said = results.filter((h) => factsOf(h).gender).length;
    if (said < n) notes.push(said ? `Only ${said} of them ${said === 1 ? "says" : "say"} who the room is for.` : "None of them says who the room is for, so ask the owner.");
  }
  return { mood: "found", text: [`I found ${rooms(n)}.`, ...notes, needsText(f)].filter(Boolean).join(" ") };
}

// Guard: messages that need a careful answer, not a search. Checked before small talk
// (lib/talk.js) and, like it, answered here in the browser, so a crisis message or an insult never reaches the
// server or Groq. Word lists in English, Tagalog and Cebuano, matched on whole words. Order
// matters: a crisis wins over an insult ("I hate myself, fuck this" gets the hotline).
// The hotline number must be checked against ncmh.gov.ph before launch.
const CRISIS = new RegExp(
  "\\b(" +
    [
      "kill(ing)? my ?self", "end(ing)? my life", "end it all", "(want|wanna) to die", "wanna die",
      "wish i (was|were) dead", "better off dead", "suicid(e|al)", "self ?harm", "(hurt|cut)(ting)? my ?self",
      "(dont|do not) want to (live|be alive)", "no reason to live",
      // Tagalog
      "magpakamatay", "nagpapakamatay", "patayin (ko )?(ang )?sarili", "gusto (ko )?(na )?(ng )?mamatay",
      "ayoko (na )?(ng )?mabuhay",
      // Cebuano
      "maghikog", "naghikog", "hikog", "gusto (na )?(ko|nako) (na )?mamatay", "patyon (nako|ko) (akong )?kaugalingon",
      "dili na (ko|nako) gusto (na )?mabuhi",
    ].join("|") +
    ")\\b",
);
const SAFETY = new RegExp(
  "\\b(" +
    [
      "harass(ed|es|ing|ment)?", "assault(ed|ing)?", "raped?", "molest(ed|ing|ation)?", "abus(e|ed|ing|ive)",
      "stalk(ed|ing|er|s)?", "grop(e|ed|ing)", "(hit|hits|beat|beats|hurt|hurts|threaten(ed|s)?|touched|punched|slapped) me(?! up)",
      "in danger", "not safe", "unsafe", "scared for my (life|safety)",
      // Tagalog
      "binastos", "minolestya", "minolestiya", "ginahasa", "sinaktan (ako|niya ako)", "binugbog", "hinipuan", "tinatakot (ako|niya ako)",
      // Cebuano
      "gibastos", "gilugos", "gikulata", "gisakit (ko|ko niya)", "gihikap", "gihadlok (ko|ko niya)",
    ].join("|") +
    ")\\b",
);
// Swearing and insults. Only a message that is nothing but these (plus words like "you", "ka",
// "bot") counts as abuse; "fucking cheap dorm near IIT" is still a search. Words that are mild
// among friends ("buang") or are also place names ("Bogo") are left out on purpose.
const FOUL =
  /\b(f+u+c+k+\w*|fck\w*|fk|fuk\w*|motherf\w*|sh+i+t+\w*|bi+tch\w*|bastards?|ass ?holes?|dicks?|cunts?|whores?|sluts?|retard(ed|s)?|idiots?|stupid|dumb|morons?|stfu|wtf|n+i+gg+\w*|fag(got)?s?|useless|trash|garbage|sucks?|worst|annoying|ugly|putang ?ina\w*|tang ?ina\w*|pakyu|pakshet|puta|gag[oai]|tanga|bob[oa]|ul[ou]l|tarantado|leche|punyeta|kupal|inutil|tite|puke|burat|hayop|pangit|yawa|pist[ei]|pisting|bilat|ot[ei]n|giatay|animal|amaw|walay pulos|walang kwenta)\b/g;
const FILLER =
  /\b(you|youre|your|ur|u|r|are|is|am|im|i|a|an|the|so|such|very|really|this|that|what|bot|ai|robot|thing|app|site|ka|ikaw|mo|ang|ng|ni|nimo|ra|man|lang|po|oy|hoy|ba|ha|kay|kaayo|talaga|naman|mga|ani|na|nga)\b/g;

// Lower case, undo the usual disguises ("f*ck", "b1tch", "sh!t"), letters and spaces only.
function plain(q) {
  return q
    .toLowerCase()
    .replace(/\bnamo\b/g, " ")
    .replace(/['’*]/g, "")
    .replace(/[1!]/g, "i")
    .replace(/0/g, "o")
    .replace(/3/g, "e")
    .replace(/[4@]/g, "a")
    .replace(/\$/g, "s")
    .replace(/[^a-z ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function guard(q) {
  const text = plain(q);
  if (CRISIS.test(text)) {
    return {
      mood: "idle",
      // 1553 is a landline short code, free only from some landlines, and most students call from
      // a mobile: so NCMH's own mobile numbers too (checked 11 Dec 2026; NCMH, DOH via PIA).
      text: "It sounds like you're going through something heavy. I can only help with rooms, but you don't have to face this alone. Call the NCMH crisis hotline, 24/7: 0917 899 8727 (Globe/TM), 0919 057 1553 (Smart/TNT) or 1553 from a landline. Call 911 if you're in danger right now.",
    };
  }
  if (SAFETY.test(text)) {
    return {
      mood: "idle",
      text: "That sounds serious. If you're in danger now, call 911. If it's about a listing or a chat on DormNamo, use Report on that page so an admin can look at it.",
    };
  }
  // replace, not test: FOUL is global, and test() on a global regex remembers where it stopped
  const rest = text.replace(FOUL, " ");
  if (rest !== text && !rest.replace(FILLER, " ").trim()) {
    return {
      mood: "none",
      text: "I'd rather keep this friendly. Tell me a school, a budget or a room type and I'll get looking.",
    };
  }
  return null;
}

// A follow-up builds on the last search instead of starting over: "with aircon too", "what
// about apartments", "cheaper". What the new message says wins; what it leaves out is kept.
const FOLLOW_UP = /^\s*(and|also|with|plus|but|what about|how about|ug|tapos|unya|pero|cheaper|nearer|closer|mas)\b|\b(too|also|instead|lang)\s*[.!?]*\s*$/i;

export function isFollowUp(q) {
  return FOLLOW_UP.test(q);
}

export function mergeFilters(before, now) {
  return {
    school: now.school ?? before.school,
    maxRent: now.maxRent ?? before.maxRent,
    gender: now.gender ?? before.gender,
    // a new room type replaces the old one ("what about apartments"); amenities add up ("with aircon too")
    types: now.types.length ? now.types : before.types,
    amenities: [...new Set([...before.amenities, ...now.amenities])],
    withinKm: now.withinKm ?? before.withinKm,
    sort: now.sort !== "rec" ? now.sort : before.sort,
    needs: [...new Set([...(before.needs ?? []), ...(now.needs ?? [])])],
  };
}

// What a failed request makes Namo say.
export function failureText(err) {
  if (err.limit) {
    return err.signedIn
      ? "That's your 30 questions for today. The filters on the page still work, and I'm back tomorrow."
      : "That's today's 5 questions for guests. Sign in for more, or use the filters on the page.";
  }
  return "I can't reach DormNamo right now. The filters on the page still work.";
}

// Questions that find rooms with today's listings. Few places publish rent yet, so none of these
// sets a budget: a first answer of "nothing found" would be a poor welcome.
// Namo remembers preferences, and only when asked. They are Discover's own preferences
// (dn2:discover-prefs, hooks/useDiscover.js), so there is one store: Discover's match %, the
// taste neuron's starting weights and Namo's order all read it. A search never changes them by
// itself; Namo offers to save it and the student says yes (a button or a typed "yes").

// The saved preferences with a search's named fields put in. Only what the search said changes:
// "dorm with Wi-Fi" sets the room type and must-haves and keeps the budget. Sort is not a preference.
export function prefsFrom(f, prefs) {
  const next = { ...prefs };
  if (f.school) next.school = f.school;
  if (f.maxRent != null) next.budget = f.maxRent;
  if (f.withinKm != null) next.within = f.withinKm;
  if (f.types.length) next.types = [...f.types];
  if (f.gender) next.gender = f.gender;
  if (f.amenities.length) next.want = [...f.amenities];
  return next;
}

// The other way round: the saved preferences as a search, for "show my best fits". Run here
// from the page's listings: no question is sent anywhere.
export function filtersFromPrefs(p) {
  return {
    school: p.school,
    maxRent: p.budget,
    gender: p.gender === "any" ? null : p.gender,
    types: [...p.types],
    amenities: [...p.want],
    withinKm: p.within,
    sort: "rec",
    needs: [],
  };
}

// Would saving this search change anything? No offer when it would not.
export const changesPrefs = (f, prefs) => JSON.stringify(prefsFrom(f, prefs)) !== JSON.stringify(prefs);

// The preferences in a few words: "near MSU-IIT, up to ₱3,000, dormitory, Wi-Fi"
export function prefsWords(p) {
  const parts = [`near ${p.school}`];
  if (p.within != null) parts.push(`within ${distanceLabel(p.within)}`);
  if (p.budget != null) parts.push(`up to ${formatPeso(p.budget)}`);
  for (const t of p.types) parts.push(t.toLowerCase());
  if (p.gender !== "any") parts.push(p.gender === "female" ? "for female students" : "for male students");
  parts.push(...p.want);
  return parts.join(", ");
}

export const isBlank = (p) => JSON.stringify({ ...p, school: NO_PREFS.school }) === JSON.stringify(NO_PREFS);

export function savedText(p) {
  let text = `Saved. Discover will now look for: ${prefsWords(p)}. You can change them anytime in Discover's preferences.`;
  if (p.budget != null) text += " While a budget is set, places that don't post their rent are left out there.";
  return text;
}

// "what do you remember", then the neuron's own sentence (lib/taste.js) when it has learned anything
export function memoryText(p, tasteLine) {
  const said = isBlank(p)
    ? "I don't remember any preferences yet. After a search, tap “Remember for Discover” and Discover will use it."
    : `Here's what I remember for Discover: ${prefsWords(p)}. Say “forget my preferences” to clear them.`;
  return tasteLine ? `${said} ${tasteLine}` : said;
}

// Namo's first line when the panel opens. A returning student with saved preferences is welcomed
// back with them, as the first DormNamo's Namo did; `back` says they have been here before.
export function welcomeText(p, name, back) {
  const hi = name ? `, ${name}` : "";
  if (back && !isBlank(p)) return `Welcome back${hi}! Still looking ${prefsWords(p)}? I can pull up your best fits, or tell me what's changed.`;
  if (back) return `Hey${hi}, good to see you again! What are we looking for today?`;
  return `Hey${hi}! I'm Namo, your room-hunting buddy. Tell me your school, your budget and what you can't live without, and I'll find rooms that fit. Or just say hi, I don't bite.`;
}

export const FORGOT_TEXT =
  "Done, I've cleared your Discover preferences. Your saved rooms stay saved, and what Discover learned from your choices is kept; “Forget what I like” in Discover clears that.";

// What a message means for Namo's memory, or null. "yes" and "no" only count right after an offer;
// useAsk checks that.
const MEMORY = [
  [/^(what do you (know|remember)( about me)?|what did i (save|tell you)|what are my (preferences|prefs)|(show|see) my (preferences|prefs)|my (preferences|prefs))$/, "show"],
  [/^(forget (me|it all|everything|my (preferences|prefs)|what i (like|said|told you))|(clear|reset|delete) my (preferences|prefs))$/, "forget"],
  [/^(remember (this|these|that|it|my preferences)|save (this|these|that|it|my preferences)|yes( please)?|yeah|yep|yup|sure|oo|opo|sige|sige lang|ok save|okay save)$/, "yes"],
  [/^(no( thanks)?|nope|nah|not now|dont|do not|ayaw|ayoko|di|hindi|wag|huwag|dili)$/, "no"],
];

export function memoryIntent(q) {
  const text = plain(q).replace(/\s+(po|please|namo)$/, "");
  for (const [re, intent] of MEMORY) if (re.test(text)) return intent;
  return null;
}

// Namo's order with the taste neuron: the same blend as the Rooms grid's "For you" (at most half
// the say, only after enough choices). It only reorders: nothing is hidden. A sort the student
// asked for ("cheapest") wins, and rooms they said "Not for me" to go last, as on the grid.
// Returns { list, ranked, why }: `why` is the neuron's reason for the first room, from its weights.
export function rankForYou(results, f, taste) {
  if (!taste?.say || f.sort !== "rec" || results.length < 2) return { list: results, ranked: false, why: null };
  const rank = new Map(results.map((h, i) => [h.id, 1 - i / results.length]));
  const hid = new Set(taste.passed);
  const score = (h) => (hid.has(h.id) ? -1 : blend(taste, h, rank.get(h.id)));
  const list = [...results].sort((a, b) => score(b) - score(a));
  const ranked = list.some((h, i) => h !== results[i]);
  return { list, ranked, why: ranked ? tasteReason(taste, list[0]) : null };
}

export const EXAMPLES = ["Dorm for girls near IIT", "Cheapest boarding house near MSU-IIT", "Room with Wi-Fi near IIT"];
