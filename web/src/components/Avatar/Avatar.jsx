import { useState } from "react";
import "./Avatar.css";

// A person's picture, or their first letter when they have none (or it fails to load).
// Decorative: the name is always written next to it, so screen readers skip it.
// `size` is "sm" (header, 34 px), "md" (chats, 40 px) or "lg" (profile, 96 px).
export default function Avatar({ name, image, size = "md" }) {
  // remembers which address broke, so a new picture is tried again
  const [broken, setBroken] = useState(null);
  const letter = (name || "?").trim().charAt(0).toUpperCase();
  return (
    <span className={`av av-${size}`} aria-hidden="true">
      {image && broken !== image ? (
        // Google's pictures refuse requests that say which site they came from
        <img src={image} alt="" referrerPolicy="no-referrer" loading="lazy" onError={() => setBroken(image)} />
      ) : (
        letter
      )}
    </span>
  );
}
