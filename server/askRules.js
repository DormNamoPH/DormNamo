// askRules.js - reads a student's question with plain rules: no AI, no network.
//
// "quiet room for a girl near IIT, under 3k, needs Wi-Fi" -> { school: "MSU-IIT", maxRent: 3000,
// gender: "female", amenities: ["Wi-Fi"], ... }. Most questions are this simple, so most never
// leave our server. Whatever the rules could not read is returned as `leftover`, and ask.js
// decides whether that is worth asking the model about.
//
// English, Tagalog and Bisaya words a student here is likely to type. Add words as real
// questions show which ones are missing.

// Keep in step with SCHOOLS and AMS in web/src/data/houses.js.
export const SCHOOLS = [
  "MSU-IIT",
  "Iligan Capitol College",
  "Iligan Medical Center College",
  "Lyceum of Iligan Foundation",
  "St. Michael's College",
  "St. Peter's College",
];
export const AMENITIES = ["Wi-Fi", "Aircon", "CR inside", "Water included"];
export const TYPES = ["Dormitory", "Boarding house", "Apartment"];
export const SORTS = ["rec", "pa", "ds"]; // recommended, cheapest first, nearest first

// Each rule is [pattern, value]. Longer names come first so "msu-iit" is not read as "msu".
const SCHOOL_WORDS = [
  [/\bmsu[\s-]?iit\b|\biit\b|\bmsu\b|\bmindanao state/, "MSU-IIT"],
  [/\biligan medical\b|\bimcc\b|\bmedical center college\b/, "Iligan Medical Center College"],
  [/\biligan capitol\b|\bicc\b|\bcapitol college\b/, "Iligan Capitol College"],
  [/\blyceum\b/, "Lyceum of Iligan Foundation"],
  [/\b(st\.?|saint|san)\s*michael'?s?\b|\bsmc\b/, "St. Michael's College"],
  [/\b(st\.?|saint|san)\s*peter'?s?\b|\bspc\b/, "St. Peter's College"],
];
const GENDER_WORDS = [
  // "for my sister" is a room for a girl, as the model is told too (ask.js, INSTRUCTIONS)
  [/\b(girls?|female|ladies|lady|ladies'|women|woman|babae|babaye|dalaga|sister|daughter|niece)\b/, "female"],
  // not "man": in Bisaya it is a filler word ("asa man?")
  [/\b(boys?|male|men|lalaki|guys?|gents|brother|son|nephew)\b/, "male"],
];
const TYPE_WORDS = [
  [/\bdorm(itory|itories|s)?\b/, "Dormitory"],
  [/\bboarding(\s*houses?)?\b|\bbh\b|\bbed\s*space\b|\bboarding\b/, "Boarding house"],
  [/\bapartments?\b|\bapt\b|\bstudio\b/, "Apartment"],
];
const AMENITY_WORDS = [
  [/\bwi-?fi\b|\binternet\b|\bwifi\b/, "Wi-Fi"],
  [/\baircon(ditioned|ditioning)?\b|\bair-?con\b|\bac\b|\ba\/c\b/, "Aircon"],
  [/\b(own|private)\s*(cr|bathroom|toilet|comfort room)\b|\bcr inside\b|\bwith cr\b/, "CR inside"],
  [/\bwater included\b|\bfree water\b|\bwith water\b/, "Water included"],
];
// What a student wants that no listing records yet: Namo answers these honestly (web/src/lib/ask.js,
// NEED_TEXT) and offers the nearest real filter where there is one ("spacious" -> apartments).
// Keep in step with NEEDS there.
// What a message is, as the model reads it: "best_for_me" ("what's the best for me") makes the
// page show the student's best fits from their saved preferences.
export const ASK_INTENTS = ["search", "best_for_me", "smalltalk", "other"];
export const NEEDS = ["space", "private", "quiet", "clean", "safe", "kitchen", "curfew", "visitors", "parking", "laundry", "pets", "food", "transport"];
const NEED_WORDS = [
  [/\b(spacious|roomy|big(ger)? (room|space|area)|large (room|space)|more space|wide|maluwag|maluwang|luag|dako nga kwarto)\b/, "space"],
  [/\b(solo|alone|by myself|privacy|private room|own room|sariling kwarto|kaugalingon nga kwarto)\b/, "private"],
  [/\b(quiet|peaceful|calm|no noise|tahimik|hilom|kalma)\b/, "quiet"],
  [/\b(clean|tidy|malinis|limpyo|hinlo)\b/, "clean"],
  [/\b(safe|secure|security|cctv|guard|ligtas|luwas)\b/, "safe"],
  [/\b(kitchen|cook(ing)?|kusina|lutoan|magluto)\b/, "kitchen"],
  [/\b(curfew|no curfew|late night)\b/, "curfew"],
  [/\b(visitors?|guests?|bisita)\b/, "visitors"],
  [/\b(parking|motor(cycle)?|garahe)\b/, "parking"],
  [/\b(laundry|labada|washing machine)\b/, "laundry"],
  [/\b(pets?|dogs?|cats?|iro|iring)\b/, "pets"],
  [/\b(food|eat|eater(y|ies)|carinderia|karinderya|kaonan|mangaon|kainan|market)\b/, "food"],
  [/\b(jeeps?|jeepney|tricycle|transport|commute|sakayan)\b/, "transport"],
];
const CHEAP = /\b(cheap(er|est)?|affordable|budget|mas barato|barato|barat|mura|baratohon)\b/;
const NEAREST = /\b(nearest|closest|nearer|closer|mas duol|pinaka\s*duol|pinakaduol|pinakamalapit)\b/;

// "under 3k", "below ₱2,500", "max 4000", "hangtod 3k", "3k budget", "less than 2.5k"
const RENT =
  /(?:under|below|less than|max(?:imum)?|up to|at most|budget(?: of| is)?|hangtod|ubos sa|dili molapas|<=?|within)?\s*(?:₱|php|p)?\s*(\d{1,3}(?:[,.]\d{3})+|\d+(?:\.\d+)?)\s*(k|thousand|libo)?\b(?!\s*(?:km|m\b|meters?|metres?|mins?|minutes?))/;
// "within 500 m", "1 km", "500m away"
const DISTANCE = /(\d+(?:\.\d+)?)\s*(km|kilometers?|kilometres?|m|meters?|metres?)\b/;

// Words that say nothing a filter could use. A question made only of these and the words the
// rules read needs no model.
const FILLER = new Set(
  `a an the and or for to of in on at with near nearby around by from i im i'm me my we need needs want wants
  looking look find search show any some room rooms place places house houses unit please pls po near
  is are it that this be can has have having also just only one am who like would something cheap good
  nice student students sa ug og ang nga ko kay ba man na ra lang kog akong ako mi kami gusto pangita
  nangita duol dapit naa mga para may ng ni si kag rent rate month monthly per pesos peso php price
  under below less than max up most within around budget hangtod ubos libo thousand k kwarto balay
  boarding bedspace asa diin where what which how about too instead plus tapos unya pero mas
  give gimme area inside there you do does allowed bring much far`.split(/\s+/),
);

function first(rules, text) {
  for (const [re, value] of rules) {
    const m = re.exec(text);
    if (m) return { value, span: m[0] };
  }
  return null;
}

function all(rules, text) {
  const found = [];
  for (const [re, value] of rules) {
    const m = re.exec(text);
    if (m && !found.some((f) => f.value === value)) found.push({ value, span: m[0] });
  }
  return found;
}

// The answer has the same shape as the model's (schemas.js, AskFilters), so the two can merge.
export function readQuestion(question) {
  let text = question.toLowerCase().replace(/\s+/g, " ");
  const used = []; // spans the rules read, removed before looking for leftovers
  const take = (hit) => {
    if (hit) used.push(hit.span);
    return hit?.value ?? null;
  };

  const school = take(first(SCHOOL_WORDS, text));
  const gender = take(first(GENDER_WORDS, text));
  const types = all(TYPE_WORDS, text).map((h) => take(h));
  const amenities = all(AMENITY_WORDS, text).map((h) => take(h));
  const needs = all(NEED_WORDS, text).map((h) => take(h));

  // distance before rent, so "within 1 km" is never read as a ₱1 budget
  let withinKm = null;
  const d = DISTANCE.exec(text);
  if (d) {
    const n = Number(d[1]);
    const km = d[2].startsWith("k") ? n : n / 1000;
    if (km > 0 && km <= 20) withinKm = Math.round(km * 10) / 10 || 0.1;
    used.push(d[0]);
    text = text.replace(d[0], " ");
  }

  let maxRent = null;
  const r = RENT.exec(text);
  if (r) {
    let n = Number(r[1].replace(/[,.](?=\d{3}\b)/g, ""));
    if (r[2]) n *= 1000;
    // a believable monthly rent; "2 rooms" or "1st year" is not a budget
    if (n >= 500 && n <= 100000) {
      maxRent = Math.round(n);
      used.push(r[0]);
    }
  }

  let sort = "rec";
  const near = NEAREST.exec(text);
  const cheap = CHEAP.exec(text);
  if (near) sort = "ds";
  // "budget is 4k" names a limit, it does not ask for the cheapest first; "budget dorm" does
  else if (cheap && !(cheap[0] === "budget" && maxRent != null)) sort = "pa";
  for (const m of [near, cheap]) if (m) used.push(m[0]);

  let rest = text;
  for (const span of used) rest = rest.replace(span, " ");
  const leftover = (rest.match(/[a-zñ']+/g) || []).filter((w) => w.length > 2 && !FILLER.has(w));

  return { filters: { school, maxRent, gender, types, amenities, withinKm, sort, needs }, leftover };
}

// Did the rules find anything at all?
export function isEmpty(f) {
  return (
    !f.school && f.maxRent == null && !f.gender && !f.types.length && !f.amenities.length && f.withinKm == null && f.sort === "rec" && !f.needs.length
  );
}
