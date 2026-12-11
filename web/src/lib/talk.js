// talk.js - Namo's conversation: small talk, questions about DormNamo, and what a student says
// about themselves. Pure functions, no React, no network: everything here runs in the browser.
//
// Ported from the first DormNamo's Namo (talk.js on `main`). How it understands a message:
//   1. every word is mapped to a shared meaning with CANON ("hi", "hello", "hey" -> hello), after
//      fixing small typos against the words Namo knows ("heelloo" -> hello, "thnks" -> thanks);
//   2. a message becomes a weighted bag of meanings, word pairs and three-letter pieces;
//   3. it is compared with every example sentence in INTENTS (TF-IDF cosine), and the closest
//      intent wins if it is close enough.
// To teach Namo: add synonyms to CANON or example sentences and replies to INTENTS.
//
// Every reply is written here by us. Nothing a model writes is ever shown.

// first word of each line = the meaning; the rest are words that mean the same
const CANON = [
  "hello hi hey heya hiya hellow helo hai yo howdy greetings hola sup wassup musta kumusta kamusta",
  "thank thanks thx ty tnx tq thankyou appreciate appreciated grateful salamat",
  "bye goodbye byee ciao cya later adios goodnight babay ingat",
  "buddy bro breh bruh brah bros dude dawg fam bestie mate pal homie pre bai dong guys",
  "good nice great awesome cool amazing helpful smart brilliant wow perfect excellent lit galing nindot",
  "bad wrong broken",
  "sad stressed stress tired lonely homesick depressed anxious worried upset hopeless frustrated overwhelmed kapoy",
  "happy glad excited yay",
  "you u your yours ur",
  "what wat whats",
  "how hows",
  "yes yeah yep yup ya sure okay okey okie yea correct right exactly oo sige",
  "no nope nah dili ayaw",
  "joke jokes funny pun bored boring",
  "haha hahaha hahahaha lol lmao hehe xd rofl",
  "name",
  "make made create created built build develop developed program programmed",
  "room rooms dorm dormitory boarding bh house apartment place unit bedspace pad",
  "price rent cost fee",
  "owner landlord landlady caretaker",
  "contact call text message reach phone number inquire inquiry",
  "safe safety scam legit legitimate trust trustworthy fake scammer",
  "match matching score percent percentage ranking rank algorithm",
  "site website app dormnamo page",
  "like love favorite favourite enjoy",
  "free paid pay charge",
  "morning",
  "afternoon",
  "evening night tonight",
  "show display list see view give",
  "find search look looking",
  "recommend suggest suggestion recommendation advice",
  "more another other others next else",
  "time clock",
  "day date today",
  "hungry eat food gutom",
  "weather wheather weater rain raining sunny ulan",
  "bot robot ai chatgpt machine program",
  "human person real",
  "visit visiting tour inspect check",
  "help commands",
];
const CMAP = {};
for (const line of CANON) {
  const words = line.split(" ");
  for (const w of words) CMAP[w] = words[0];
}

const IGNORE =
  /^(namo|the|a|an|is|are|am|im|i|me|my|to|of|for|be|do|does|did|can|could|would|will|please|so|very|much|really|just|po)$/;

// Each intent: example sentences (`ex`), replies taken in turn (`say`), Namo's face (`mood`),
// and optionally: `act` (something useAsk does: show, more, prefs, help), `pend` (what a "yes"
// right after should do), `link` (a button to another page).
// {name} is the student's first name (dropped with its comma for a guest), {greet} the time of day.
const INTENTS = [
  {
    id: "greet",
    mood: "found",
    ex: ["hi", "hello", "hey there", "good morning", "good afternoon", "good evening", "whats up", "sup", "yo", "hello namo", "kumusta"],
    say: [
      "{greet}, {name}! Namo here. What kind of room are we hunting for today?",
      "Hey, {name}! Want something cheap, close to campus, or with Wi-Fi? Tell me and I'll dig.",
      "Uy, hi, {name}! Ready when you are. Tell me your school and what you need.",
    ],
  },
  {
    id: "howru",
    mood: "found",
    ex: ["how are you", "how are you doing", "hows it going", "are you okay", "how is your day", "how have you been", "kumusta ka", "kamusta ka na", "musta ka", "how r u"],
    say: [
      "Doing great, thanks for asking! Just sorting rooms all day, my favourite thing. How's the hunt going for you?",
      "All good here, {name}! Better now that someone's chatting with me. You?",
    ],
  },
  {
    id: "fine",
    mood: "found",
    ex: ["im fine", "im good", "doing well", "not bad", "great thanks", "doing great", "all good", "okay lang"],
    say: ["Nice, glad to hear it! Want me to pull up your best fits?"],
    pend: "show",
  },
  {
    id: "thanks",
    mood: "found",
    ex: ["thank you", "thanks", "thank you so much", "thanks a lot", "ty", "appreciate it", "salamat kaayo"],
    say: ["You're welcome!", "Anytime, {name}!", "No problem! Anything else you want in a room?"],
  },
  {
    id: "bye",
    mood: "found",
    ex: ["bye", "goodbye", "see you", "see you later", "good night", "gotta go", "talk later", "ingat"],
    say: [
      "Bye, {name}! Good luck with the room hunt. I'll remember your preferences on this device.",
      "See you! Close me with the X whenever, I'll be right here.",
    ],
  },
  {
    id: "who",
    mood: "idle",
    ex: ["who are you", "what are you", "whats your name", "introduce yourself", "what is namo", "who is namo"],
    say: [
      "I'm Namo, DormNamo's room buddy! I turn what you tell me into a search and show you real listings. I never make up rents or distances, and I remember what you like on this device when you say so.",
    ],
  },
  {
    id: "bot",
    mood: "idle",
    ex: ["are you a bot", "are you human", "are you real", "are you ai", "are you chatgpt", "is this a bot", "are you a person"],
    say: [
      "I'm a helper, not a person. Simple rules read your words, and an AI service helps with the ones they miss, but every word I say was written by the DormNamo team, and every room I show is a real listing.",
    ],
  },
  {
    id: "maker",
    mood: "idle",
    ex: ["who made you", "who created you", "who built you", "who is your creator", "who made this site"],
    say: ["The DormNamo team built me, here in Iligan, to make room hunting less of a headache."],
  },
  {
    id: "help",
    mood: "idle",
    act: "help",
    ex: ["help", "what can you do", "how do i use you", "what should i say", "commands", "what do you do", "how does this work", "how do i use this site"],
  },
  {
    id: "opinion",
    mood: "found",
    ex: ["what do you like about this website", "what do you like about dormnamo", "why should i use this", "what is good about this site", "why dormnamo", "is this site good"],
    say: [
      "Honestly? Every room here is a real place, and nobody guesses the rent. If an owner hasn't posted it, I say so. Plus Discover learns what you like, so it gets better the more you use it.",
      "My favourite part: you can compare places without walking to every one of them in the rain. And the distances are honest straight lines from campus.",
    ],
  },
  {
    id: "free",
    mood: "idle",
    ex: ["is this free", "do i have to pay", "is dormnamo free", "how much does this cost", "is it free to use"],
    say: ["Yep, free for students! Owners can list their places for free too."],
  },
  {
    id: "how_match",
    mood: "idle",
    ex: ["how does matching work", "what does match mean", "how do you rank rooms", "what is the percent", "explain the match score", "why this recommendation"],
    say: [
      "In Discover, every room gets a match % from your preferences: distance and budget count most, then who it's for, the room type and your must-haves. Unknown details are never guessed. And as you save rooms or tap “Not for me”, a small learning model in your browser nudges the order towards what you like.",
    ],
    link: { label: "Open Discover", href: "#/discover" },
  },
  {
    id: "norent",
    mood: "idle",
    ex: ["why no price", "why rate on request", "why is rent missing", "why no amenities", "is the info accurate", "why dont you show the price"],
    say: [
      "Most owners here don't post their rent or amenities online, so I show “Rate on request” instead of guessing. Message the owner or visit to confirm. Heads up: when you set a budget, those places drop out, because I can't know if they fit.",
    ],
  },
  {
    id: "data",
    mood: "idle",
    ex: ["where do you get your data", "where is the data from", "are the listings real", "where do the listings come from", "how do you know about the dorms"],
    say: [
      "The rooms are real places near the campuses, from public Google Maps listings plus places owners add themselves. Maps and nearby shops come from OpenStreetMap. What I know about you is only what you tell me or do here.",
    ],
  },
  {
    id: "contact",
    mood: "idle",
    ex: ["how do i contact the owner", "how to reserve", "how to book a room", "can i call the landlord", "owner number", "how do i inquire", "how to rent a room", "how do i get the room"],
    say: [
      "Open a room and tap “I'm interested · Message” to chat with the owner right here on DormNamo. Ask about the rent, the deposit and if there's still a slot, then visit before you pay anything.",
    ],
  },
  {
    id: "pay",
    mood: "idle",
    ex: ["how do i pay", "is there a deposit", "how much is the deposit", "do i pay in advance", "can i pay online", "how to pay rent", "can i pay through dormnamo", "do i need a deposit"],
    say: [
      "DormNamo doesn't take payments: you pay the owner directly. Ask in the chat what the deposit and advance are, visit before you pay anything, and get a receipt every time.",
    ],
  },
  {
    id: "visit_tips",
    mood: "idle",
    ex: ["what should i ask the landlord", "tips for visiting", "what to check when visiting", "checklist", "advice for renting", "what to look for in a room", "first time renting"],
    say: [
      "Good things to check on a visit: the exact rent, deposit and advance; whether water and electricity are included or sub-metered; curfew and visitor rules; the water pressure, Wi-Fi signal, locks and the CR; and how many share a room. Ask a current tenant too if you can.",
    ],
  },
  {
    id: "scam",
    mood: "idle",
    ex: ["how do i avoid scams", "is this legit", "can i trust the listing", "fake listing", "scam", "is dormnamo legit", "is it a scam"],
    say: [
      "Never send a deposit before you've visited and met the owner. Check the place matches its photos, ask a current tenant, and get a receipt for every payment. If a listing looks off, use Report on its page and an admin will check it.",
    ],
  },
  {
    id: "sad",
    mood: "idle",
    ex: ["im stressed", "im tired", "i feel sad", "im homesick", "im lonely", "so hard to find a room", "tired of looking for a room", "im worried", "i give up", "im overwhelmed", "this is frustrating", "kapoy na"],
    say: [
      "That sounds rough, {name}. Room hunting is stressful, especially far from home. Let's make it smaller: tell me the one thing that matters most, price, distance or Wi-Fi, and we start there.",
      "I hear you. Take a breath, we'll find something together. Want me to show your best fits so far?",
    ],
    pend: "show",
  },
  {
    id: "happy",
    mood: "found",
    ex: ["im happy", "yay", "i found a room", "im excited", "i got a place", "finally found one"],
    say: ["Yay! That's great news, {name}!", "Love that energy! Congrats, and good luck with the move."],
  },
  {
    id: "praise",
    mood: "found",
    ex: ["youre smart", "good job", "you are helpful", "great bot", "nice one", "awesome", "youre the best", "very helpful", "galing mo"],
    say: ["Aww, thank you! You just made my day.", "Hehe, thanks, {name}! I'm still learning, so that means a lot.", "Stop it, I'm blushing. Anything else I can find for you?"],
  },
  {
    id: "complaint",
    mood: "idle",
    ex: ["the landlord was rude", "the owner was rude", "the caretaker was mean", "i had a bad experience", "they were rude to me", "they ignored me when i visited"],
    say: [
      "Sorry that happened, {name}. If you stayed there, you can leave a review on the room's page, and if something was wrong with the listing, use Report. Want me to show you other places?",
    ],
    pend: "show",
  },
  {
    id: "confused",
    mood: "none",
    ex: ["you dont understand", "this is not working", "you are wrong", "that is wrong", "bad bot", "that makes no sense"],
    say: [
      "Sorry about that, {name}, I'm still learning. Short phrases work best, like “dorm near IIT”, “cheaper” or “with Wi-Fi”.",
    ],
  },
  {
    id: "joke",
    mood: "found",
    ex: ["tell me a joke", "make me laugh", "say something funny", "joke", "im bored", "entertain me"],
    say: [
      "Why did the student bring a ladder to the boarding house? They heard the rent was going up.",
      "My favourite room type? A bed-space, because I'm always tired of searching.",
      "Landlord: “The room comes with a view.” Me: “Of what?” Landlord: “The neighbour's wall.”",
      "I told my roommate to stop using my Wi-Fi. Now we have a strong connection.",
    ],
  },
  {
    id: "laugh",
    mood: "found",
    ex: ["haha", "lol", "hehe", "lmao", "hahaha"],
    say: ["Glad that landed! Anything else?", "Hehe. Okay, back to rooms?"],
  },
  {
    id: "ack",
    mood: "idle",
    ex: ["ok", "okay", "noted", "cool", "i see", "alright", "got it", "nice", "ah okay"],
    say: ["Anything else you're looking for? You can change the search, like “cheaper” or “with Wi-Fi”.", "Cool cool. I'm here if you need anything."],
  },
  {
    id: "nah",
    mood: "found",
    ex: ["hell nah", "nah", "no way", "nope", "not really", "nah im good", "ayaw"],
    say: ["Haha, fair enough. I'm here whenever you want to look at rooms.", "Okay okay, no pressure! Say the word when you're ready."],
  },
  {
    id: "time",
    mood: "idle",
    ex: ["what time is it", "what day is it", "whats the date today", "what is today"],
    say: ["It's {time} on {day}."],
  },
  {
    id: "casual",
    mood: "found",
    ex: ["bro", "yo bro", "hey man", "yo dude", "whats good", "sup bro", "hey dude", "wassup bro", "uy bai"],
    say: [
      "Hey, {name}! What's up? Room hunting, or just hanging out?",
      "Yo! Need a place near campus? Tell me your budget and I'm on it.",
    ],
  },
  {
    id: "intro",
    mood: "found",
    ex: ["im a student", "im a freshman", "first year student", "im new here", "transferee", "im from out of town"],
    say: [
      "Nice to meet you, {name}! Welcome. Tell me your school, your budget and how far you're okay walking, and I'll find a good fit.",
      "Welcome! First things first: which school, and about how much can you pay a month?",
    ],
  },
  {
    id: "me",
    mood: "found",
    ex: ["what is my name", "who am i", "do you know me", "do you remember me", "say my name"],
    say: ["You're {name}! And I remember your room preferences on this device. Ask “what do you remember” to see them."],
    guest: "I don't know your name, you haven't signed in! But I remember your room preferences on this device. Ask “what do you remember” to see them.",
  },
  {
    id: "show",
    mood: "found",
    act: "show",
    ex: ["show me rooms", "recommend a room", "find me a place", "what rooms are available", "any suggestions", "show matches", "best room for me", "where should i stay", "give me options", "what do you recommend", "show my best fits", "whats the best for me", "which is best for me", "what suits me", "what fits me", "best for me", "what should i pick", "what should i choose", "i want a good place", "i want a good one", "a good room", "find me a good place", "something good", "the best one", "a nice place", "i want a nice room", "good place"],
  },
  {
    id: "more",
    mood: "found",
    act: "more",
    ex: ["more", "show more", "other options", "next", "anything else", "more rooms", "show others", "gimme more", "show all"],
  },
  {
    id: "discover",
    mood: "idle",
    ex: ["how does discover work", "how do i swipe", "what is discover", "what is the for you page", "how to like a room", "how do i save a room"],
    say: [
      "Discover is one room per screen: swipe up (or use the arrow keys) for the next one. Tap the heart or double-tap the photo to save a room, or “Not for me” to hide it. Every choice teaches it what you like.",
    ],
    link: { label: "Open Discover", href: "#/discover" },
  },
  {
    id: "owner",
    mood: "found",
    ex: ["how do i list my boarding house", "i am an owner", "add my property", "advertise my place", "i own a dorm", "list my place", "im a landlord"],
    say: ["Owners can list for free! Make a landowner account and add your place, photos and all."],
    link: { label: "List your place", href: "#/landowners" },
  },
  {
    id: "love",
    mood: "found",
    ex: ["do you love me", "are you single", "will you marry me", "date me", "do you have a crush", "i love you namo"],
    say: ["Haha, my heart belongs to well-ventilated rooms with 24/7 water. But I'll help you find yours!"],
  },
  {
    id: "food",
    mood: "idle",
    ex: ["im hungry", "where to eat", "food near campus", "where can i buy food"],
    say: [
      "Same, honestly. Every room page shows the shops and eateries nearby on its map, from OpenStreetMap. Open one and scroll to “Nearby”.",
    ],
  },
  {
    id: "weather",
    mood: "idle",
    ex: ["whats the weather", "is it raining", "will it rain", "is it hot today"],
    say: [
      "I can't check the weather, sorry! Iligan gets plenty of rain though, so a place close to campus saves you wet walks.",
    ],
  },
];

// Close enough to count. Below it, the message goes on to the room search.
const THRESH = 0.55;

// ---- features
const tok = (s) =>
  s
    .toLowerCase()
    .replace(/[’']/g, "")
    .replace(/[^a-z0-9\- ]/g, " ")
    .split(/\s+/)
    .filter(Boolean);

// typo repair against Namo's known words ("mornin" -> morning, "heelloo" -> hello)
const KNOWN = new Set();
const BY_LEN = {};
function know(w) {
  if (KNOWN.has(w)) return;
  KNOWN.add(w);
  (BY_LEN[w.length] ??= []).push(w);
}
Object.keys(CMAP).forEach(know);

function lev(a, b, max) {
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    let low = i;
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (cur[j] < low) low = cur[j];
    }
    if (low > max) return max + 1;
    prev = cur;
  }
  return prev[b.length];
}
const FIXED = new Map(); // each unknown word is repaired once
function fix(w) {
  if (KNOWN.has(w) || w.length < 4 || /\d/.test(w)) return w;
  if (!FIXED.has(w)) {
    // "heelloo": squeeze repeated letters first, then allow 1 or 2 edits
    const squeezed = w.replace(/(.)\1+/g, "$1");
    let best = KNOWN.has(squeezed) ? squeezed : w;
    if (best === w) {
      const max = w.length < 7 ? 1 : 2;
      let bd = max + 1;
      for (let L = w.length - max; L <= w.length + max; L++)
        for (const c of BY_LEN[L] ?? []) {
          const d = lev(w, c, max);
          if (d < bd) {
            bd = d;
            best = c;
          }
        }
    }
    FIXED.set(w, best);
  }
  return FIXED.get(w);
}
const canon = (w) => CMAP[w] || CMAP[w.replace(/s$/, "")] || CMAP[w.replace(/(ing|ed)$/, "")] || CMAP[fix(w)] || w;

// meaningful words only ("the", "is", "please" don't count)
const words = (text) => tok(text).filter((w) => !IGNORE.test(w)).map(canon);

// harmless extras that don't change what a short message means ("bye FOR NOW", "thanks MAN")
const FILLER = /^(as|well|too|also|now|then|again|though|anyway|btw|man|bro|buddy|lot|lots|so|for|all|at|there|here|today|lang|gyud|jud|na)$/;

function feats(text) {
  const f = {};
  const ws = tok(text).map(canon);
  let kept = ws.filter((w) => !IGNORE.test(w));
  if (!kept.length) kept = ws; // "you?" still needs something
  const add = (k, v) => (f[k] = (f[k] || 0) + v);
  kept.forEach((w, i) => {
    add("w:" + w, 1);
    if (i) add("b:" + kept[i - 1] + "_" + w, 0.7);
    const g = "#" + w + "#";
    if (w.length > 2) for (let j = 0; j < g.length - 2; j++) add("c:" + g.slice(j, j + 3), 0.25);
  });
  return f;
}

// ---- the index, built once: IDF over all examples, and feature -> examples that have it
for (const it of INTENTS) for (const e of it.ex) tok(e).forEach(know);
const DOCS = [];
const DF = {};
for (const it of INTENTS)
  for (const e of it.ex) {
    const f = feats(e);
    DOCS.push({ it, ex: e, f, ws: words(e), t: tok(e).join(" ") });
    for (const k of Object.keys(f)) DF[k] = (DF[k] || 0) + 1;
  }
const IDF = {};
for (const k of Object.keys(DF)) IDF[k] = Math.log(1 + DOCS.length / DF[k]);

function weigh(f) {
  const v = {};
  let n = 0;
  for (const k of Object.keys(f)) {
    const x = f[k] * (IDF[k] || Math.log(1 + DOCS.length));
    v[k] = x;
    n += x * x;
  }
  return { v, n: Math.sqrt(n) || 1 };
}
const POST = {};
DOCS.forEach((d, i) => {
  d.w = weigh(d.f);
  for (const k of Object.keys(d.w.v)) (POST[k] ??= []).push([i, d.w.v[k]]);
});

// The closest intent: { it, score } (it may be null).
export function classify(text) {
  // A message that is word for word an example is that example. Without this, examples that differ
  // only in ignored words tie: "what can you do" (help) and "what are you" (who) are both "what you".
  const exact = DOCS.find((d) => d.t === tok(text).join(" "));
  if (exact) return { it: exact.it, score: 1, len: exact.ws.length };
  const q = weigh(feats(text));
  const dot = {};
  for (const k of Object.keys(q.v)) for (const [i, x] of POST[k] ?? []) dot[i] = (dot[i] || 0) + q.v[k] * x;
  const qw = words(text);
  let best = { it: null, score: 0, len: 0 };
  for (const i of Object.keys(dot)) {
    const d = DOCS[i];
    let s = dot[i] / (q.n * d.w.n);
    // Containment: the message says everything the example says plus at most two extra words
    // ("im fine AS WELL"). Cosine alone punishes those harmless extras. A one-word example ("lol",
    // "bye") only stretches over filler, so "my roommate snores lol" is not a laugh.
    const extra = qw.filter((w) => !d.ws.includes(w));
    const ok = extra.length <= 2 && (d.ws.length >= 2 || extra.every((w) => FILLER.test(w)));
    if (ok && s >= 0.3) s = Math.max(s, 0.88 * Math.min(1, dot[i] / (d.w.n * d.w.n)));
    // a tie goes to the example that covers more of the message ("i want a good one" over "nice one")
    if (s > best.score + 1e-9 || (Math.abs(s - best.score) < 1e-9 && d.ws.length > best.len)) best = { it: d.it, score: s, len: d.ws.length };
  }
  return best;
}

// ---- replies
let turn = 0; // replies are taken in turn, so Namo doesn't repeat itself
export function fill(s, name) {
  const d = new Date();
  const h = d.getHours();
  return s
    .replace(/,? \{name\}/g, (m) => (name ? m.replace("{name}", name) : ""))
    .replace(/\{name\}/g, name || "")
    .replace(/\{greet\}/g, h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening")
    .replace(/\{time\}/g, d.toLocaleTimeString("en-PH", { hour: "numeric", minute: "2-digit" }))
    .replace(/\{day\}/g, d.toLocaleDateString("en-PH", { weekday: "long", month: "long", day: "numeric" }));
}

export const HELP_TEXT =
  "Here's what I can do: find rooms (“boarding house for girls near IIT with Wi-Fi”), refine them (“cheaper”, “with aircon too”), and remember what you like for Discover. Tell me about yourself too, like “I'm on a tight budget” or “I have online classes”, and I'll tune your preferences. Ask “what do you remember” anytime, or “forget my preferences” to start over.";

// Words that make a message a room search. With these, small talk must be a very close match,
// so "is it safe near IIT" searches instead of giving scam tips.
const SEARCHY =
  /\b(dorm\w*|rooms?|places?|boarding|bh|apartments?|apt|bedspace|near|within|under|below|budget|cheap\w*|wifi|wi-fi|aircon|cr|girls?|boys?|ladies|female|male|km|php|pesos?|\d{3,}|\d+k|iit|msu|capitol|imcc|icc|lyceum|michael'?s?|peter'?s?|smc|spc)\b/i;

// Namo's reply to a message as conversation, or null for a room search.
// Returns { id, mood, text, act?, pend?, link? }.
export function understand(q, name) {
  // "I SAID I want..." means "I want...", but a bare "ok" is a message of its own
  const rest = q.replace(/^\s*(i (said|told you|already said)|like i said|ok(ay)?|so|well|alright)\b[\s,!.]*/i, "");
  if (rest.trim()) q = rest;
  const best = classify(q);
  if (!best.it) return null;
  const need = SEARCHY.test(q) ? 0.9 : THRESH;
  if (best.score < need) return null;
  const it = best.it;
  let text = null;
  if (it.say) text = !name && it.guest ? it.guest : fill(it.say[turn++ % it.say.length], name);
  return { id: it.id, mood: it.mood, text, act: it.act, pend: it.pend, link: it.link };
}

// ---- what a student says about themselves ("I'm broke", "I have online classes")
// Only whole ideas count, never single words, so "the girl at the gate" sets nothing. Each one
// says back what Namo understood (`why`) and either changes Discover's preferences (`patch`, a
// function of the current ones, shown with Undo), asks one follow-up with buttons (`ask`), or, for
// what no listing records yet, only says so (`note`).
const SAYS = [
  {
    re: /\b(broke|tight budget|low budget|limited budget|student budget|no money|walay kwarta|walang pera|save money|can'?t afford|cannot afford|too expensive|on a budget|money is tight|budget[- ]friendly|kuripot)\b/,
    why: "you're on a tight budget",
    ask: {
      text: "About how much can you pay a month? Heads up: with a budget set, places that don't post their rent drop out of Discover.",
      choices: [
        ...[2000, 3000, 4000].map((b) => ({ label: `Up to ₱${b.toLocaleString("en-PH")}`, patch: { budget: b } })),
        { label: "No limit for now", patch: { budget: null } },
      ],
    },
  },
  {
    re: /\b(more budget|bigger budget|higher budget|can (spend|pay) more|money (is )?not (an )?(issue|problem)|don'?t mind paying)\b/,
    why: "you can spend a bit more",
    patch: () => ({ budget: null }),
    did: "taken the budget limit off in Discover",
  },
  {
    re: /\b(don'?t (want|like) to walk( far)?|hate walking|lazy to walk|tamad maglakad|right next to (the )?(campus|school)|walking distance)\b/,
    why: "you'd rather not walk far",
    ask: {
      text: "How far is okay, as the crow flies from campus?",
      choices: [0.5, 1, 2].map((km) => ({ label: km < 1 ? `${km * 1000} m` : `${km} km`, patch: { within: km } })),
    },
  },
  {
    re: /\b(don'?t mind (the |a )?(walk|distance|commute)|far is (fine|ok(ay)?)|can commute|ride (a )?jeep)\b/,
    why: "distance isn't a big deal for you",
    patch: () => ({ within: null }),
    did: "taken the distance limit off in Discover",
  },
  {
    re: /\b(online class\w*|zoom|google meet|stream\w*|gaming|gamer|netflix|work from home|wfh|remote work|need (the )?internet|strong signal)\b/,
    why: "you need a solid connection",
    patch: (p) => ({ want: [...new Set([...p.want, "Wi-Fi"])] }),
    did: "added Wi-Fi to your must-haves in Discover",
  },
  {
    re: /\b(so hot|too hot|hate (the )?heat|init kaayo|mainit|can'?t sleep (when|if) (it'?s )?hot|need (an? )?(ac|aircon))\b/,
    why: "the heat gets to you",
    patch: (p) => ({ want: [...new Set([...p.want, "Aircon"])] }),
    did: "added aircon to your must-haves in Discover",
  },
  {
    re: /\b(own (cr|bathroom|toilet)|private (cr|bathroom|toilet)|don'?t (want|like) to share (the |a )?(cr|bathroom|toilet))\b/,
    why: "you want your own CR",
    patch: (p) => ({ want: [...new Set([...p.want, "CR inside"])] }),
    did: "added CR inside to your must-haves in Discover",
  },
  {
    re: /\b(i'?m (a )?(girl|woman|lady|female)|i am (a )?(girl|woman|lady|female)|babae (ko|ako)|girls only|ladies only)\b/,
    why: "you're looking for a place for girls",
    patch: () => ({ gender: "female" }),
    did: "set Discover to places for female students",
  },
  {
    re: /\b(i'?m (a )?(guy|boy|man|male|dude)|i am (a )?(guy|boy|man|male)|lalaki (ko|ako)|boys only|guys only)\b/,
    why: "you're looking for a place for guys",
    patch: () => ({ gender: "male" }),
    did: "set Discover to places for male students",
  },
  {
    re: /\b(can'?t sleep|light sleeper|study in peace|need (to )?focus|quiet (place|room|area)|no noise|loud neighbou?rs?|dirty|cockroach\w*|bed ?bugs?)\b/,
    why: "you want a quiet, clean place",
    note: "Listings here don't say how quiet or clean they are yet, so ask the owner and a current tenant when you visit.",
  },
  {
    // not a bare "kitchen", "curfew" or "visitors": "is there a curfew" is a question, answered by
    // the search's needs (NEED_TEXT in lib/ask.js), not "Got it, you come home late"
    re: /\b(cook (my )?own|meal prep|i like to cook|rice cooker|own food)\b/,
    why: "you like to cook",
    note: "Listings don't record kitchens yet, so ask the owner if you can cook in the room or a shared kitchen.",
  },
  {
    re: /\b(come home late|go home late|get home late|night shift|out late)\b/,
    why: "you come home late",
    note: "Curfews aren't in the listings yet, so ask the owner before you commit. Some boarding houses lock up early.",
  },
  {
    re: /\b(my friends? (will )?(come|visit|over)|group study|study group)\b/,
    why: "you'll have visitors",
    note: "Visitor rules aren't in the listings yet, so ask the owner when you message them.",
  },
];

// Words that make a statement part of a search instead: "I'm a girl looking for a dorm near IIT"
// goes to the search (and its offer to remember), not here.
const SEARCH_PART =
  /\b(dorm\w*|boarding|bh|apartments?|apt|bedspace|\d{3,}|\d+k|km|iit|msu|capitol|imcc|icc|lyceum|michael'?s?|peter'?s?|smc|spc|looking for|find|show)\b/i;

// What a message says about the student, or null. { why, patch?, did?, ask?, note? }
export function aboutMe(q) {
  const text = q.toLowerCase().replace(/[’]/g, "'");
  // "with own CR", "and aircon": a follow-up to the last search, not news about the student
  if (SEARCH_PART.test(text) || /^\s*(with|and|also|plus|what about|how about)\b/.test(text)) return null;
  for (const s of SAYS) if (s.re.test(text)) return s;
  return null;
}

// Is the student repeating themselves or getting frustrated ("I SAID I WANT A GOOD PLACE", the
// same message twice)? Then Namo read them wrong: it says sorry and shows rooms instead of
// answering the same way again.
const plainText = (q) => q.toLowerCase().replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();
export function frustrated(q, previous) {
  if (/^\s*i (said|told you|already said)\b/i.test(q)) return true;
  const letters = q.replace(/[^a-z]/gi, "");
  if (letters.length >= 6 && letters === letters.toUpperCase()) return true; // shouting
  if (!previous) return false;
  const a = plainText(q);
  const b = plainText(previous);
  return a.length > 3 && (a === b || a.includes(b) || b.includes(a));
}
