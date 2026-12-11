import { db } from "./db.js";
import { LIVE } from "./listings.js";

// The check every reply Groq writes for Namo must pass before a student sees it (server/ask.js).
// Ralph decided on 10 Dec 2026 that the model may talk, within the dorm-listing context, when
// Namo has nothing of its own to say. Facts stay ours: a reply may be friendly and point the way,
// but it may not state a price, a number, a distance, a room's name or what a place offers. The
// page shows those from the real listings. Anything that breaks a rule is dropped whole (never
// edited), and Namo says its own fixed line instead.
//
// Like the first DormNamo's NamoGuard (shared/js/namo/namo-guard.js on `main`).

const MAX_LENGTH = 300;

const BANNED = [
  /\d/, // any number: rents, distances, counts, phone numbers, times
  /[₱$%@]/,
  /\b(pesos?|php|km|kilomet\w*|met(er|re)s?|minutes?|mins?|percent|hours?)\b/i,
  /\b(https?|www\.|\.com|\.ph)\b/i,
  /\b(guarantee\w*|promise\w*|verified|vacan(t|cy|cies)|slots? (left|open|available)|reserve\w*|discount\w*)\b/i,
  // a claim about what places have: "it has Wi-Fi", "they offer aircon", "includes water"
  /\b(has|have|offers?|includes?|comes? with|provides?)\s+(free\s+|its own\s+|a\s+)?(wi-?fi|internet|aircon|air-?con|ac|cr|bathroom|water|kitchen|parking|laundry|curfew)\b/i,
  // advice it must not give
  /\b(diagnos\w*|medic(al|ine)|prescri\w*|lawyer|legal advice|invest\w*|loan)\b/i,
  /\p{Extended_Pictographic}/u, // no emoji, by the owner's rule
];

// The live listings' names, refreshed every 10 minutes, so a reply can never name a room.
let names = [];
let namesAt = 0;
async function listingNames() {
  if (Date.now() - namesAt < 10 * 60e3) return names;
  try {
    const { rows } = await db.query(`select lower(name) as name from listings where ${LIVE}`);
    names = rows.map((r) => r.name).filter((n) => n.length >= 4);
    namesAt = Date.now();
  } catch {
    // the database is down: keep the last list; an empty list still blocks numbers and claims
  }
  return names;
}

// The reply if it may be shown, else null.
export async function checkReply(text) {
  const reply = (text ?? "").replace(/\s+/g, " ").trim();
  if (!reply || reply.length > MAX_LENGTH) return null;
  if (BANNED.some((re) => re.test(reply))) return null;
  if ((reply.match(/[.!?](\s|$)/g) ?? []).length > 3) return null; // short: two or three sentences at most
  const lower = reply.toLowerCase();
  if ((await listingNames()).some((n) => lower.includes(n))) return null;
  return reply;
}
