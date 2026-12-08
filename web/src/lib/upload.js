// Sending a photo to Cloudinary, in two steps:
// 1. shrink it here, in the browser, so a 4 MB phone photo does not travel whole;
// 2. ask our server to sign the upload, upload straight to Cloudinary, then tell our
//    server what was uploaded. The file never passes through our server.
// The promise the server keeps is in docs/api.md, under "Photos".

// A listing photo: a card is 800 px at most; twice that is enough on a sharp screen, and
// below 0.82 JPEG quality starts to show. Chat photos pass smaller settings (useInbox.js).
const LISTING = { maxSide: 1600, quality: 0.82 };
export const MAX_BYTES = 10 * 1024 * 1024; // what we accept before shrinking
export const KINDS = ["image/jpeg", "image/png", "image/webp"];

// Reads the file into a picture, draws it smaller, and hands back the smaller file.
// Returns the file untouched if anything goes wrong, since the upload still works.
export async function shrink(file, { maxSide, quality } = LISTING) {
  try {
    const picture = await createImageBitmap(file);
    const scale = Math.min(1, maxSide / Math.max(picture.width, picture.height));
    if (scale === 1 && file.size < 1024 * 1024) return file; // already small enough

    const canvas = document.createElement("canvas");
    canvas.width = Math.round(picture.width * scale);
    canvas.height = Math.round(picture.height * scale);
    canvas.getContext("2d").drawImage(picture, 0, 0, canvas.width, canvas.height);
    picture.close();

    const blob = await new Promise((done) => canvas.toBlob(done, "image/jpeg", quality));
    if (!blob || blob.size >= file.size) return file; // shrinking made it bigger: keep the first
    return new File([blob], file.name.replace(/\.[^.]+$/, "") + ".jpg", { type: "image/jpeg" });
  } catch {
    return file;
  }
}

// The three steps above, for any place a photo goes: `base` is "/api/listings/7" or
// "/api/threads/12", whose photo-signature and photos routes do the asking and the saving.
// `size` is how far to shrink it first ({ maxSide, quality }).
// Answers with what the server saved. Throws an Error with a sentence a person can read.
export async function upload(base, file, size = LISTING) {
  if (!KINDS.includes(file.type)) throw new Error("Photos must be JPEG, PNG or WebP.");
  if (file.size > MAX_BYTES) throw new Error("That photo is too big. 10 MB is the most.");

  const permission = await fetch(`${base}/photo-signature`, { method: "POST" });
  const signed = await permission.json().catch(() => ({}));
  if (!permission.ok) throw new Error(signed.error || "Could not start the upload.");

  const small = await shrink(file, size);
  const form = new FormData();
  form.append("file", small);
  form.append("api_key", signed.apiKey);
  form.append("timestamp", signed.timestamp);
  form.append("signature", signed.signature);
  form.append("folder", signed.folder); // exactly what the server signed, or Cloudinary refuses
  if (signed.type) form.append("type", signed.type); // "authenticated": a private chat photo
  if (signed.transformation) form.append("transformation", signed.transformation); // a size cap

  const sent = await fetch(`https://api.cloudinary.com/v1_1/${signed.cloudName}/image/upload`, {
    method: "POST",
    body: form,
  });
  const asset = await sent.json().catch(() => ({}));
  if (!sent.ok) throw new Error(asset.error?.message || "Cloudinary would not take that photo.");

  // tell our server, repeating Cloudinary's own answer so the server can check its signature
  const saved = await fetch(`${base}/photos`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      publicId: asset.public_id,
      version: asset.version,
      signature: asset.signature,
      width: asset.width,
      height: asset.height,
    }),
  });
  const photo = await saved.json().catch(() => ({}));
  if (!saved.ok) throw new Error(photo.error || "The photo uploaded but could not be saved.");
  return photo;
}

// Puts one photo on a listing.
export const uploadPhoto = (listingId, file) => upload(`/api/listings/${listingId}`, file);

export async function removePhoto(listingId, photoId) {
  const res = await fetch(`/api/listings/${listingId}/photos/${photoId}`, { method: "DELETE" });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || "Could not remove that photo.");
  }
}
