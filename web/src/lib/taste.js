// taste.js - a one-neuron network that learns what one student likes, in their own browser.
//
// The training loop is the one in docs/neural-network.svg, at its smallest:
//   forward:  score = sigmoid(w · x + b)        x = one room as numbers between 0 and 1
//   error:    score - y                         y = 1 for a heart, 0 for "Not for me"
//   backward: w -= rate * (error * x + pull)    gradient descent; `pull` is explained below
// One neuron has one weight per feature, so its weights *are* the explanation: a big weight on
// "near" means "you tend to save places close to campus", and the page can say so. A deeper
// network would fit a handful of choices by memorising them, and could not say why.
//
// The weights start from the student's Discover preferences (the "prior") and are pulled back
// towards them while training, so three taps cannot outweigh what the student told us. Nothing
// here is stored or sent anywhere: the neuron is trained again from the hearts and hidden rooms
// each time it is needed, which takes a millisecond.

import { factsOf } from "./match.js";

const clamp = (v) => Math.max(0, Math.min(1, v));

// What the neuron sees of a room. `likes` finishes "You tend to save ...".
// A missing fact is 0.5 (neither), never a guess: no published rent is its own feature.
const FEATURES = [
  { key: "near", likes: "places close to campus", x: (h) => (h.d == null ? 0.5 : 1 - Math.min(h.d, 3) / 3) },
  { key: "cheap", likes: "places with lower rent", x: (h) => (h.p == null ? 0.5 : 1 - clamp((h.p - 1000) / 9000)) },
  { key: "noRent", likes: "places that don't publish their rent", x: (h) => (h.p == null ? 1 : 0) },
  { key: "rated", likes: "well-rated places", x: (h) => ((h.tr ?? h.r) == null ? 0.5 : clamp(((h.tr ?? h.r) - 1) / 4)) },
  { key: "dorm", likes: "dormitories", x: (h) => (h.t === "Dormitory" ? 1 : 0) },
  { key: "boarding", likes: "boarding houses", x: (h) => (h.t === "Boarding house" ? 1 : 0) },
  { key: "apartment", likes: "apartments", x: (h) => (h.t === "Apartment" ? 1 : 0) },
  { key: "female", likes: "places for female students", x: (h, f) => (f.gender?.includes("female") ? 1 : 0) },
  { key: "male", likes: "places for male students", x: (h, f) => (f.gender?.includes("male") ? 1 : 0) },
  { key: "wifi", likes: "places with Wi-Fi", x: (h, f) => (f.has("Wi-Fi") ? 1 : 0) },
  { key: "aircon", likes: "places with aircon", x: (h, f) => (f.has("Aircon") ? 1 : 0) },
  { key: "cr", likes: "places with their own CR", x: (h, f) => (f.has("CR inside") ? 1 : 0) },
];

const RATE = 0.5; // learning rate
const EPOCHS = 300; // passes over the examples; plenty for a dozen of them
const PULL = 0.15; // how strongly the weights are held near the prior
const MIN_CHOICES = 3; // fewer than this and the neuron says nothing
const FULL_SAY = 20; // choices after which the neuron has its full share of the ranking
const MAX_SAY = 0.5; // that share: never more than half, the facts (lib/match.js) keep the rest
const SHOW = 0.35; // a learned weight must move this far from the prior to be called a taste

export function featuresOf(h) {
  const facts = factsOf(h);
  return FEATURES.map((f) => f.x(h, facts));
}

// Starting weights from Discover's preferences: what the student told us before any choice.
function priorFrom(prefs) {
  const w = Object.fromEntries(FEATURES.map((f) => [f.key, 0]));
  w.near = prefs.within != null ? 1.5 : 0.5; // students mostly want to be close; more if they said so
  w.rated = 0.5;
  if (prefs.budget != null) w.cheap = 1.5;
  if (prefs.types.includes("Dormitory")) w.dorm = 1;
  if (prefs.types.includes("Boarding house")) w.boarding = 1;
  if (prefs.types.includes("Apartment")) w.apartment = 1;
  if (prefs.gender === "female") w.female = 1;
  if (prefs.gender === "male") w.male = 1;
  if (prefs.want.includes("Wi-Fi")) w.wifi = 1;
  if (prefs.want.includes("Aircon")) w.aircon = 1;
  if (prefs.want.includes("CR inside")) w.cr = 1;
  return FEATURES.map((f) => w[f.key]);
}

const sigmoid = (z) => 1 / (1 + Math.exp(-z));
const dot = (w, x) => w.reduce((sum, wi, i) => sum + wi * x[i], 0);

// Train the neuron. `liked` and `passed` are listing ids; `forgot` holds the ids the student
// asked us to forget ("Forget what I like"), which are left out.
// Returns { w, b, prior, n, say, passed }: `say` is the neuron's share of the ranking, 0 to 0.5.
export function learnTaste(listings, { liked, passed, prefs, forgot }) {
  const prior = priorFrom(prefs);
  const skip = new Set([...forgot.liked, ...forgot.passed]);
  const likedSet = new Set(liked);
  const examples = [];
  for (const h of listings) {
    if (skip.has(h.id)) continue;
    if (likedSet.has(h.id)) examples.push({ x: featuresOf(h), y: 1 });
    else if (passed.includes(h.id)) examples.push({ x: featuresOf(h), y: 0 });
  }

  const w = [...prior];
  let b = 0;
  const n = examples.length;
  if (n) {
    for (let epoch = 0; epoch < EPOCHS; epoch++) {
      const gw = w.map((wi, i) => PULL * (wi - prior[i]));
      let gb = 0;
      for (const { x, y } of examples) {
        const error = sigmoid(dot(w, x) + b) - y; // forward pass, then how wrong it was
        for (let i = 0; i < w.length; i++) gw[i] += (error * x[i]) / n; // backward pass
        gb += error / n;
      }
      for (let i = 0; i < w.length; i++) w[i] -= RATE * gw[i]; // the weight update
      b -= RATE * gb;
    }
  }
  const say = n < MIN_CHOICES ? 0 : Math.min(MAX_SAY, (n / FULL_SAY) * MAX_SAY);
  // `passed`: the hidden rooms it learned from, so "For you" can put them last
  const learnedPassed = passed.filter((id) => !skip.has(id));
  return { w, b, prior, n, say, passed: learnedPassed };
}

// How much the neuron thinks this student will like a room, 0 to 1.
export function tasteScore(model, h) {
  return sigmoid(dot(model.w, featuresOf(h)) + model.b);
}

// Blend the neuron with a score from the facts (0 to 1). With no choices yet, the facts alone.
export function blend(model, h, factScore) {
  return (1 - model.say) * factScore + model.say * tasteScore(model, h);
}

// Why the neuron put this room up, in the student's words, or null. Only what it learned counts
// (the weight's move away from the prior), so it never repeats back a preference as a discovery.
// Only for a room the neuron ranks up, and only a taste strong enough to show in the summary.
export function tasteReason(model, h) {
  if (!model.say || tasteScore(model, h) < 0.5) return null;
  const x = featuresOf(h);
  let best = null;
  FEATURES.forEach((f, i) => {
    const moved = model.w[i] - model.prior[i];
    const learned = moved * x[i];
    if (moved > SHOW && learned > 0 && (!best || learned > best.learned)) best = { learned, text: f.likes };
  });
  return best ? `You tend to save ${best.text}` : null;
}

// What it has learned so far, for "What we've learned": { likes: [...], skips: [...] }.
export function tasteSummary(model) {
  const moved = FEATURES.map((f, i) => ({ text: f.likes, by: model.w[i] - model.prior[i] }));
  return {
    likes: moved.filter((m) => m.by > SHOW).sort((a, b) => b.by - a.by).slice(0, 3).map((m) => m.text),
    skips: moved.filter((m) => m.by < -SHOW).sort((a, b) => a.by - b.by).slice(0, 2).map((m) => m.text),
  };
}

export { MIN_CHOICES };

// "From your 8 choices, you tend to save dormitories and places with Wi-Fi, and skip boarding
// houses." Used by Discover's preferences and the Rooms grid's "For you" order.
const list = (items) => (items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`);

export function tasteSentence({ n, say, likes, skips }) {
  if (!say) {
    const more = MIN_CHOICES - n;
    return `Save or hide ${more === 1 ? "1 more room" : `${more} more rooms`} and this learns what you like.`;
  }
  const from = `From your ${n} choices`;
  if (!likes.length && !skips.length) return `${from}, nothing stands out yet.`;
  const parts = [];
  if (likes.length) parts.push(`you tend to save ${list(likes)}`);
  if (skips.length) parts.push(`${likes.length ? "" : "you "}skip ${list(skips)}`);
  return `${from}, ${parts.join(", and ")}.`;
}
