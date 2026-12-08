// Offers in a chat (Messages, phase 2). Pure logic, no React.
//
// An offer message carries { rent, moveIn, status, replaces }. The page only ever fetches *new*
// messages, so it never sees an old offer's status change; instead, every change posts a
// system line { offerId, outcome }, and a counter-offer names the one it `replaces`. Reading
// those gives each offer's status now.
export function offerStatus(rows) {
  const outcome = {};
  const replaced = new Set();
  for (const m of rows) {
    if (m.kind === "system" && m.data?.offerId) outcome[m.data.offerId] = m.data.outcome;
    if (m.kind === "offer" && m.data?.replaces) replaced.add(m.data.replaces);
  }
  return (m) => outcome[m.id] ?? (replaced.has(m.id) && m.data.status === "open" ? "replaced" : m.data.status);
}

// Today in Iligan as YYYY-MM-DD: the earliest move-in day the server accepts
export const todayHere = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Manila" }).format(new Date());

// A year from today: the latest move-in day the server accepts
export function inAYear() {
  const d = new Date(todayHere() + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + 366);
  return d.toISOString().slice(0, 10);
}

// "Fri, 1 Jan 2027". A move-in day is a calendar day, so it is read in UTC: no time zone can
// turn it into the day before.
const dayFmt = new Intl.DateTimeFormat("en-PH", {
  weekday: "short",
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});
export const moveInText = (iso) => dayFmt.format(new Date(iso + "T00:00:00Z"));
