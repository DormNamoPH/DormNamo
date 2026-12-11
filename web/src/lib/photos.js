// photos.js - which picture a listing shows.
//
// Most owners have not uploaded photos yet. Until they do, cards, the strip and the room page show
// example student rooms from public/img/sample/, always badged "Example room", because they are
// not that dorm. (The area photos in public/img/area/ were used before; they are no longer shown.)

// Stand-in room photos, used only until owners upload their own. They are NOT this dorm, and
// the gallery says so on the picture, the same way an area photo does. No credit line: these
// are placeholders, not a photographer's work we are leaning on.
export const SAMPLE_PHOTOS = [
  { src: "/img/sample/room-1.jpg", width: 800, height: 500, alt: "a dorm room with two raised beds, a desk and a chair" },
  { src: "/img/sample/room-2.jpg", width: 547, height: 365, alt: "a dorm room with a built-in wardrobe and a bunk bed" },
  { src: "/img/sample/room-3.jpg", width: 516, height: 387, alt: "a dorm room with a tall wardrobe, a bed and a desk" },
];

// The pictures for one listing: the owner's own photos when there are any, otherwise the one
// area photo the card showed. The area photo comes from the listing's id, not from where the
// card sat in the grid, so a shared link opens on the same picture the card showed.
export function shotsFor(h) {
  if (h.ph?.length) {
    return h.ph.map((p) => ({
      key: `own-${p.id}`,
      src: p.url,
      width: p.width,
      height: p.height,
      alt: `${h.n}, photo from the owner`,
      caption: p.credit || "",
      area: false,
    }));
  }
  // No owner photos: stand-ins, so the page still shows what a student room looks like.
  // The area photos stay on the cards, where they describe the place; a gallery headed
  // "the room" is no place for a picture of a street.
  return SAMPLE_PHOTOS.map((p, i) => ({
    key: `sample-${i}`,
    src: p.src,
    width: p.width,
    height: p.height,
    alt: `Example of a student room: ${p.alt}. Not a photo of ${h.n}.`,
    caption: "",
    sample: true,
  }));
}

// Which example room a card shows. It comes from the listing's id, not from where the card sits
// in the grid, so the card and the strip agree. Sequential ids would cycle 1-2-3 down a grid of
// three columns and stack the same photo in each column; multiplying by a large odd number first
// scatters them.
export function samplePhotoFor(h) {
  const k = Math.imul(h?.id ?? 0, 2654435761) >>> 0;
  return SAMPLE_PHOTOS[k % SAMPLE_PHOTOS.length];
}
