// match.js - how well a place fits a student's Discover preferences.
//
// Pure functions, no React. Each place is checked against each preference and every check ends
// in one of three answers: it fits (true), it does not (false), or we do not know (null). Most
// places publish little, so "we do not know" is common, and the card says so instead of guessing.
//
// Must-haves (school, distance, budget, room type, who it is for) hide a place that is known not
// to fit. The budget follows the site's rule: with a budget set, a place with no published rent
// is hidden too, never guessed into range. Nice-to-haves (Wi-Fi, aircon...) only move the score.

import { formatPeso } from "./format.js";

export const NO_PREFS = { school: "MSU-IIT", within: null, budget: null, types: [], gender: "any", want: [] };

// how much each check counts towards the match %
const WEIGHT = { dist: 3, budget: 3, gender: 2, type: 1, want: 1, rating: 1 };

// What a place's own words say. Facts from the built-in list win; otherwise the name, the
// description and the amenities are read. Only clear words count: "Ladies' Dormitory" says who
// it is for, a missing "Wi-Fi" says nothing.
export function factsOf(h) {
  const text = `${h.n} ${h.ds ?? ""}`.toLowerCase();
  const am = (h.am ?? []).join(" ").toLowerCase();
  const gender = h.facts?.gender ?? (/\bboys?\b|\bmale-only|\bfor men\b/.test(text) ? ["male"] : /ladies|\bgirls?\b|\bfemale/.test(text) ? ["female"] : null);
  const wifi = h.facts?.wifi ?? (/wi-?fi/.test(am) ? true : /weak internet|no wi-?fi/.test(text) ? false : null);
  const has = (word) => (word === "Wi-Fi" ? wifi : new RegExp(word.replace("-", "-?"), "i").test(am) ? true : null);
  return { gender, has };
}

// One place against the preferences: { fits, pct, reasons, unknown }.
// `fits` false means a must-have is known to fail and Discover leaves the place out.
// `reasons` are what fits, best first; `unknown` what nobody has confirmed yet.
export function judge(h, prefs) {
  const checks = []; // { k, ok, says, unknown }
  const add = (k, ok, says, unknown) => checks.push({ k, ok, says, unknown });
  const f = factsOf(h);

  // must-haves
  if (h.s !== prefs.school || h.d == null) return { fits: false };
  if (prefs.within != null && h.d > prefs.within) return { fits: false };
  if (prefs.budget != null && (h.p == null || h.p > prefs.budget)) return { fits: false };
  if (prefs.types.length && !prefs.types.includes(h.t)) return { fits: false };
  if (prefs.gender !== "any" && f.gender && !f.gender.includes(prefs.gender)) return { fits: false };

  // what counts towards the score. Distances are straight lines, and the card says so.
  add("dist", h.d <= (prefs.within ?? 1), `${h.d.toFixed(1)} km from ${h.s} (straight line)`);
  if (prefs.budget != null) add("budget", true, `Within your budget (${formatPeso(h.p)} a month)`);
  if (prefs.types.length) add("type", true, `${h.t}, as you asked`);
  if (prefs.gender !== "any")
    add("gender", f.gender ? true : null, prefs.gender === "female" ? "For female students" : "For male students", "Who it is for is not stated");
  for (const w of prefs.want) add("want", f.has(w), w, `${w} not confirmed`);
  const rating = h.tr ?? h.r ?? null;
  add("rating", rating == null ? null : rating >= 4, `Rated ${rating?.toFixed(1)} by ${h.tr != null ? "tenants" : "Google reviewers"}`);

  let total = 0;
  let known = 0;
  let met = 0;
  for (const c of checks) {
    const w = WEIGHT[c.k];
    total += w;
    if (c.ok == null) continue;
    known += w;
    if (c.ok) met += w;
  }
  // the share of known checks that fit, trimmed when little is known: three facts all fitting
  // should not beat ten facts mostly fitting
  const pct = known ? Math.round((met / known) * (0.7 + 0.3 * (known / total)) * 100) : 0;
  return {
    fits: true,
    pct,
    reasons: checks.filter((c) => c.ok === true).sort((a, b) => WEIGHT[b.k] - WEIGHT[a.k]).map((c) => c.says),
    unknown: checks.filter((c) => c.ok == null && c.unknown).map((c) => c.unknown),
  };
}

// The deck: places that fit, best match first, then nearest. `skip` holds ids already decided.
// Also says how many were left out by the must-haves, so the page can tell the student.
export function deckFor(listings, prefs, skip) {
  const judged = listings.filter((h) => !skip.has(h.id)).map((h) => ({ h, m: judge(h, prefs) }));
  const deck = judged.filter((x) => x.m.fits).sort((a, b) => b.m.pct - a.m.pct || a.h.d - b.h.d);
  return { deck, hidden: judged.length - deck.length };
}
