// photos.js - area photos from Wikimedia Commons. No listing has its own photos yet, so every
// card shows one of these, labelled "Area photo" with a visible credit (CC BY-SA asks for it).

export const AREA_PHOTOS = [
  {
    src: "/img/area/tibanga-avenue-500.jpg",
    width: 500,
    height: 375,
    alt: "Andres Bonifacio Avenue in Tibanga, the main road beside MSU-IIT, lined with shops and fast-food places",
    credit: "Patrickroque01",
    license: "CC BY-SA 4.0",
    page: "https://commons.wikimedia.org/wiki/File:Iligan_Tibanga,_Andres_Bonfacio_Avenue_(Iligan,_Lanao_Del_Norte;_10-15-2023).jpg",
  },
  {
    src: "/img/area/msu-iit-gym-500.jpg",
    width: 500,
    height: 225,
    alt: "The MSU-IIT gymnasium with the big MSU-IIT letters in front and students walking by",
    credit: "Exec8",
    license: "CC BY-SA 4.0",
    page: "https://commons.wikimedia.org/wiki/File:Facade_of_Mindanao_State_University_%E2%80%93_Iligan_Institute_of_Technology_Gymnasium.jpg",
  },
];

// Rotating by list position makes neighbours differ. With an even number of columns that would
// stack the same photo down each column, so shift by one on every row as well.
export function photoFor(position, columns) {
  const k = columns % 2 === 0 ? position + Math.floor(position / columns) : position;
  return AREA_PHOTOS[k % AREA_PHOTOS.length];
}
