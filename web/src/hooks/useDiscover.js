import { useEffect, useState } from "react";
import { NO_PREFS } from "../lib/match.js";

// Discover's memory, in this browser only: the student's preferences and the places they passed.
// Likes are not here: a like is the heart, kept by useSaved (on the account for a student).
const PREFS_KEY = "dn2:discover-prefs";
const PASSED_KEY = "dn2:discover-passed";
// "Forget what I like": the hearts and hidden rooms there were at that moment, which the taste
// neuron (lib/taste.js) leaves out from then on. The hearts themselves stay saved.
const FORGOT_KEY = "dn2:taste-forgot";

function read(key, fallback) {
  try {
    const value = JSON.parse(localStorage.getItem(key));
    return value ?? fallback;
  } catch {
    return fallback; // storage blocked or broken JSON: start fresh
  }
}
function write(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // private mode or full storage: it still works for this visit
  }
}

function readForgot() {
  const f = read(FORGOT_KEY, {});
  const ids = (list) => (Array.isArray(list) ? list.filter(Number.isInteger) : []);
  return { liked: ids(f.liked), passed: ids(f.passed) };
}

// Everything the taste neuron learns from besides the hearts, read fresh: the Rooms grid uses
// this, as Discover's own copy (below) only lives while Discover is open.
export function readTaste() {
  return {
    prefs: { ...NO_PREFS, ...read(PREFS_KEY, {}) },
    passed: read(PASSED_KEY, []).filter(Number.isInteger),
    forgot: readForgot(),
  };
}

// The preferences, read and written from outside Discover: Namo saves a search here when the
// student says yes, and Discover reads them when it next opens.
export const readPrefs = () => ({ ...NO_PREFS, ...read(PREFS_KEY, {}) });
export const savePrefs = (prefs) => write(PREFS_KEY, prefs);

// Whether this browser has been asked for preferences once (the welcome step, or a first visit to
// Discover), answered or skipped. Only true or nothing: never asked twice, never nagged.
const ASKED_KEY = "dn2:prefs-asked";
export const wasAsked = () => read(ASKED_KEY, false) === true;
export const markAsked = () => write(ASKED_KEY, true);

// Forget what the neuron learned so far: every heart and hidden room as of now.
export function forgetTaste(liked) {
  const forgot = { liked: [...liked], passed: read(PASSED_KEY, []).filter(Number.isInteger) };
  write(FORGOT_KEY, forgot);
  return forgot;
}

export function useDiscover() {
  // an old saved copy may miss newer fields; the defaults fill them in
  const [prefs, setPrefs] = useState(() => ({ ...NO_PREFS, ...read(PREFS_KEY, {}) }));
  const [passed, setPassed] = useState(() => read(PASSED_KEY, []).filter(Number.isInteger));
  const [forgot, setForgot] = useState(readForgot);

  useEffect(() => write(PREFS_KEY, prefs), [prefs]);
  useEffect(() => write(PASSED_KEY, passed), [passed]);

  return {
    prefs,
    setPrefs,
    passed,
    pass: (id) => setPassed((list) => (list.includes(id) ? list : [...list, id])),
    unpass: (id) => setPassed((list) => list.filter((n) => n !== id)),
    clearPassed: () => setPassed([]),
    forgot,
    forget: (liked) => setForgot(forgetTaste(liked)),
  };
}
