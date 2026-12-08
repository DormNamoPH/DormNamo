import { z } from "zod";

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

// One chat message. Text only in phase 1; it must say something.
export const NewMessage = z.strictObject({
  body: text(2000).min(1),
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
