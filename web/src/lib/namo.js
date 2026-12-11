// namo.js - Namo, the little house, as pixel art. Pure data, no React (components/Namo draws it).
//
// A 16 x 17 grid: 15 rows of body with a free row above it, so a walking step can lift the body
// one pixel, and the feet on the bottom row. Each pose is the body plus its eyes, extras (a
// sparkle, thinking dots) and feet. The design was approved on the Namo mascot canvas.

const COLOUR = {
  Y: "#ffc83d", // roof, the DormNamo gold
  y: "#e5a400", // eave and door
  B: "#0a47a9", // walls, the DormNamo blue
  h: "#2f6fd6", // light on the left wall
  N: "#0a2f73", // feet and thinking dots, navy
  W: "#ffffff", // eyes
  P: "#ff9db0", // cheeks
  s: "#8fc1ff", // a sweat drop
};

const BODY = [
  ".......YY.......",
  "......YYYY......",
  ".....YYYYYY.....",
  "....YYYYYYYY....",
  "...YYYYYYYYYY...",
  "..YYYYYYYYYYYY..",
  ".yyyyyyyyyyyyyy.",
  "..hBBBBBBBBBBB..",
  "..hBBBBBBBBBBB..",
  "..BBBBBBBBBBBB..",
  ".BBBBBBBBBBBBBB.",
  "..BBPBBBBBBPBB..",
  "..BBBBByyBBBBB..",
  "..BBBBByyBBBBB..",
  "..BBBBByyBBBBB..",
];

// eye pixels as [x, y] in body rows
const EYES = {
  centre: [[5, 9], [5, 10], [10, 9], [10, 10]],
  ahead: [[6, 9], [6, 10], [11, 9], [11, 10]], // looking the way it walks (right; the page flips it)
  shut: [[4, 10], [5, 10], [10, 10], [11, 10]],
  up: [[6, 8], [6, 9], [11, 8], [11, 9]],
  happy: [[4, 10], [5, 9], [6, 10], [9, 10], [10, 9], [11, 10]], // ^ ^
};
const STAND = [[3, 16], [11, 16]]; // left pixel of each 2-wide foot, as [x, grid row]

const POSES = {
  idle: { eyes: "centre" },
  blink: { eyes: "shut" },
  think: { eyes: "up", extra: [[11, 0, "N"], [13, 0, "N"], [15, 0, "N"]] },
  found: { eyes: "happy", extra: [[2, 1, "Y"], [1, 2, "Y"], [2, 2, "Y"], [3, 2, "Y"], [2, 3, "Y"]] },
  none: { eyes: "shut", extra: [[14, 7, "s"], [14, 8, "s"]] },
  stand: { eyes: "ahead" },
  step1: { eyes: "ahead", lift: 1, feet: [[12, 16], [2, 15]] }, // front foot out, back foot up
  step2: { eyes: "ahead", lift: 1, feet: [[4, 16], [11, 15]] }, // back foot down, front foot up
};

// One <path> per colour, each pixel run "M x y h n v1 h -n z": a few paths instead of 150 rects.
function build({ eyes, extra = [], lift = 0, feet = STAND }) {
  const grid = Array.from({ length: 17 }, () => Array(16).fill("."));
  const top = 1 - lift;
  BODY.forEach((row, y) => [...row].forEach((c, x) => c !== "." && (grid[y + top][x] = c)));
  for (const [x, y] of EYES[eyes]) grid[y + top][x] = "W";
  for (const [x, y, c] of extra) grid[y + top][x] = c;
  for (const [x, y] of feet) grid[y][x] = grid[y][x + 1] = "N";

  const d = {};
  grid.forEach((row, y) => {
    for (let x = 0; x < 16; ) {
      const c = row[x];
      let n = 1;
      while (x + n < 16 && row[x + n] === c) n++;
      if (c !== ".") d[c] = (d[c] || "") + `M${x} ${y}h${n}v1h-${n}z`;
      x += n;
    }
  });
  return Object.entries(d).map(([c, path]) => ({ fill: COLOUR[c], d: path }));
}

// Built once, when this file loads: the poses never change.
export const NAMO = Object.fromEntries(Object.entries(POSES).map(([name, pose]) => [name, build(pose)]));
