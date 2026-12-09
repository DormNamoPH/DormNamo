import { useEffect, useState } from "react";
import { NO_PREFS } from "../lib/match.js";

// Discover's memory, in this browser only: the student's preferences and the places they passed.
// Likes are not here: a like is the heart, kept by useSaved (on the account for a student).
const PREFS_KEY = "dn2:discover-prefs";
const PASSED_KEY = "dn2:discover-passed";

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

export function useDiscover() {
  // an old saved copy may miss newer fields; the defaults fill them in
  const [prefs, setPrefs] = useState(() => ({ ...NO_PREFS, ...read(PREFS_KEY, {}) }));
  const [passed, setPassed] = useState(() => read(PASSED_KEY, []).filter(Number.isInteger));

  useEffect(() => write(PREFS_KEY, prefs), [prefs]);
  useEffect(() => write(PASSED_KEY, passed), [passed]);

  return {
    prefs,
    setPrefs,
    passed,
    pass: (id) => setPassed((list) => (list.includes(id) ? list : [...list, id])),
    unpass: (id) => setPassed((list) => list.filter((n) => n !== id)),
    clearPassed: () => setPassed([]),
  };
}
