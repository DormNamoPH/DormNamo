// What a report can say, per target. The server accepts the same reasons (server/schemas.js):
// a listing can be out of date, a chat cannot, and only a chat can be harassment.
export const LISTING_REASONS = [
  ["scam", "It looks like a scam"],
  ["wrong_info", "The details are wrong (rent, photos, place)"],
  ["unavailable", "It is no longer available"],
  ["other", "Something else"],
];
export const REVIEW_REASONS = [
  ["wrong_info", "It is false or misleading"],
  ["harassment", "It is abusive or names someone"],
  ["other", "Something else"],
];
export const CHAT_REASONS = [
  ["harassment", "Harassment or abuse"],
  ["scam", "A scam or a request for money up front"],
  ["other", "Something else"],
];

// The short names the admin reads
export const REASON = {
  scam: "Scam",
  wrong_info: "Wrong details",
  unavailable: "No longer available",
  harassment: "Harassment",
  other: "Other",
};
