import { z } from "zod";
import { AMENITIES, ASK_INTENTS, NEEDS, SCHOOLS, SORTS, TYPES } from "./askRules.js";

// What the server accepts in a request body. Any key not listed here is rejected, so a
// listing can never arrive carrying its own id, rating, owner or status.
// These shapes must match docs/api.md.

const text = (max) => z.string().trim().max(max);
const amenities = z.array(text(40).min(1)).max(10);
// only real web links: without this, "javascript:alert(1)" passes as a URL and ends up
// in the page's <a href>
const webUrl = z.url({ protocol: /^https?$/ }).max(500);

// The fields, none of them filled in for you. Both shapes below are built from this.
const fields = z.strictObject({
  name: text(120).min(2),
  type: z.enum(["Dormitory", "Boarding house", "Apartment"]),
  area: text(120).nullish(),
  school: text(80),
  // straight-line km from campus; the owner may not know it
  distanceKm: z.number().min(0).max(99.99).nullish(),
  // pesos a month. null means "not published": never a guess, never 0.
  rent: z.number().int().positive().max(1000000).nullish(),
  contact: text(40).nullish(),
  amenities,
  description: text(2000).nullish(),
  mapsUrl: webUrl.nullish(),
  // the pin on the map, or null to take it off. Only inside a box around Iligan City: every
  // listing is there, and a pin in the sea is a slip of the mouse.
  location: z
    .strictObject({
      lat: z.number().min(7.9).max(8.5),
      lng: z.number().min(123.9).max(124.6),
    })
    .nullish(),
});

// A new listing: name and type are required, and two fields have a sensible default.
// `draft: true` keeps it private to its owner instead of sending it to be checked.
export const NewListing = fields.extend({
  school: text(80).default("MSU-IIT"),
  amenities: amenities.default([]),
  draft: z.boolean().default(false),
});

// Why an admin sends a listing back. Its owner reads this, so it must say something.
export const SendBack = z.strictObject({
  reason: text(300).min(3),
});

// An edit: any subset of the same fields, but it must change something. No defaults here,
// or editing the rent would also quietly wipe the amenities.
export const ListingEdit = fields
  .partial()
  .refine((v) => Object.keys(v).length > 0, { message: "Send at least one field to change." });

// "I'm interested · Message": an optional first note to the landowner.
export const Interest = z.strictObject({
  note: text(2000).optional(),
});

// One text message in a chat; it must say something. Photos come through NewChatPhoto.
export const NewMessage = z.strictObject({
  body: text(2000).min(1),
});

// An offer in a chat: rent a month in whole pesos, the move-in day, and an optional note.
// The day's range (not in the past, within a year) is checked in messages.js, against the date
// in Iligan, since "today" depends on the time zone.
export const NewOffer = z.strictObject({
  rent: z.number().int().min(500).max(100000),
  moveIn: z.iso.date(),
  note: text(500).optional(),
});

// The answer to an offer: the other person accepts or declines, its maker withdraws it.
export const OfferAction = z.strictObject({
  action: z.enum(["accept", "decline", "withdraw"]),
});

// A report. Each target has its own reasons: a listing can be out of date, a chat cannot.
// The note is optional; an empty one is stored as none.
const reportNote = text(500).optional();
export const ListingReport = z.strictObject({
  reason: z.enum(["scam", "wrong_info", "unavailable", "other"]),
  note: reportNote,
});
export const ChatReport = z.strictObject({
  reason: z.enum(["harassment", "scam", "other"]),
  note: reportNote,
});

// A review can be false or abusive; it cannot be out of date the way a listing is.
export const ReviewReport = z.strictObject({
  reason: z.enum(["wrong_info", "harassment", "other"]),
  note: reportNote,
});

// A tenant's review: stars overall, optional stars per topic, and words. Writing it again
// replaces the old one (one per student per place).
const stars = z.number().int().min(1).max(5);
export const NewReview = z.strictObject({
  overall: stars,
  water: stars.nullish(),
  noise: stars.nullish(),
  landlord: stars.nullish(),
  walk: stars.nullish(),
  body: text(2000).min(10, "Say a little more: at least 10 characters."),
});

// The landowner's one public answer under a review
export const ReviewReply = z.strictObject({
  reply: text(1000).min(1, "Write a reply first."),
});

// An admin's decision on a report. "takedown" is for a listing (it goes back to its owner as a
// draft, as with "send back") or a review (hidden from all but its author); the note says why.
// "suspend" suspends one person, `userId`: the listing's owner, the review's author, or someone
// in the reported chat. The note is the reason they read when
// they try to sign in.
export const ReportDecision = z
  .strictObject({
    action: z.enum(["close", "takedown", "suspend"]),
    note: text(300).min(3).optional(),
    userId: text(100).min(1).optional(),
  })
  .refine((v) => v.action !== "takedown" || v.note, {
    message: "Say why it is coming down. Its owner or author reads this.",
    path: ["note"],
  })
  .refine((v) => v.action !== "suspend" || v.note, {
    message: "Say why. The person reads this when they try to sign in.",
    path: ["note"],
  })
  .refine((v) => v.action !== "suspend" || v.userId, {
    message: "Choose who to suspend.",
    path: ["userId"],
  });

// A photo Cloudinary has just accepted. The browser repeats back what Cloudinary told it;
// the server checks the signature before believing any of it, so these rules only keep the
// shape sane. See docs/api.md, "Photos".
export const NewPhoto = z.strictObject({
  publicId: text(200).min(1),
  version: z.number().int().positive(),
  signature: z.string().regex(/^[a-f0-9]{40}$/, "Not a Cloudinary signature."),
  width: z.number().int().positive().max(20000),
  height: z.number().int().positive().max(20000),
  credit: text(120).nullish(),
});

// A photo sent in a chat: the same check as a listing's, without a credit line.
export const NewChatPhoto = NewPhoto.omit({ credit: true });

// A person's display name: shown in chats and, for a landowner, on their listings.
const displayName = text(60).min(2, "At least 2 characters.");

// The welcome step after a first Google sign-in. The role is set here once, then locked.
export const Setup = z.strictObject({
  role: z.enum(["student", "owner"]),
  name: displayName,
});

// Changing your name later. The role is not here: it never changes after setup.
export const ProfileEdit = z.strictObject({ name: displayName });

// Ask Namo (ask.js). The question a student types, capped so a paste of a whole page never
// reaches the model.
export const Ask = z.strictObject({
  q: text(300).min(2),
});

// What the model must send back for a question: filters only, from fixed lists. Anything else
// (a sentence, a made-up school, a rent of 0) fails here and the rules' answer is used alone.
export const AskFilters = z.strictObject({
  school: z.enum(SCHOOLS).nullable(),
  maxRent: z.number().int().min(500).max(100000).nullable(),
  gender: z.enum(["female", "male"]).nullable(),
  types: z.array(z.enum(TYPES)).max(3),
  amenities: z.array(z.enum(AMENITIES)).max(4),
  withinKm: z.number().min(0.1).max(20).nullable(),
  sort: z.enum(SORTS),
  needs: z.array(z.enum(NEEDS)).max(NEEDS.length), // wants no listing records yet: Namo answers them honestly
});

// What the model sends back: the filters, what kind of message it was, and a short reply that
// server/askReply.js checks before anyone sees it.
export const ModelAnswer = AskFilters.extend({
  intent: z.enum(ASK_INTENTS),
  reply: z.string().max(1000),
});
