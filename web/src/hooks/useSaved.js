import { useEffect, useState } from "react";

// Saved rooms (the hearts) live in this browser only, as a list of listing names.
// They move to the database once there are logins.
const KEY = "dn2:saved";

function load() {
  try {
    const value = JSON.parse(localStorage.getItem(KEY) || "[]");
    return Array.isArray(value) ? value : [];
  } catch {
    return []; // storage blocked or broken JSON: start empty
  }
}

export function useSaved() {
  // passing the function (not load()) means it runs only on the first render
  const [saved, setSaved] = useState(load);

  // whenever the list changes, write it back
  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(saved));
    } catch {
      // private mode or full storage: the heart still works for this visit
    }
  }, [saved]);

  function toggle(name) {
    setSaved((list) => (list.includes(name) ? list.filter((n) => n !== name) : [...list, name]));
  }

  return { isSaved: (name) => saved.includes(name), toggle };
}
