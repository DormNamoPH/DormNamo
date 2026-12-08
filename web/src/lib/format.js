// format.js - how numbers and listing facts are written on the page.

const peso = new Intl.NumberFormat("en-PH", { style: "currency", currency: "PHP", maximumFractionDigits: 0 });

// 4000 -> "₱4,000"
export function formatPeso(n) {
  return peso.format(n);
}

// Distances are straight-line from the campus centre, never walking routes.
// A listing an owner added has no distance yet: say where it is, and never guess a number.
export function distanceText(h) {
  return h.d == null ? `Near ${h.s}` : `${h.d.toFixed(1)} km from ${h.s}`;
}

// Some listings say "Not listed" in the contact field, so look for a digit.
export function hasPhone(h) {
  return /\d/.test(h.c || "");
}

// "+63 955 801 7633" -> "tel:+639558017633"
export function telHref(phone) {
  return "tel:" + phone.replace(/[^\d+]/g, "");
}

export function reviewsText(count, word = "review") {
  return `${count} ${word}${count === 1 ? "" : "s"}`;
}
