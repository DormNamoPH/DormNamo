import { useEffect, useRef, useState } from "react";

// Namo pacing in the corner: every 15 to 25 seconds it walks a few steps out, stops, looks
// around and walks back; in between it blinks. One timer while `active`; none under reduced
// motion, where Namo just stands. Returns { x, dir, pose } for components/Namo.

const TICK = 90; // ms per frame, slow enough to read as pixel art
const STEP = 3; // px per frame
const REACH = 28; // px it walks out: what the pill has room for beside Namo
const WALK = ["stand", "step1", "stand", "step2"];

const reduced = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
const restTicks = () => Math.round((15000 + Math.random() * 10000) / TICK);

export function useNamoWalk(active) {
  const [view, setView] = useState({ x: 0, dir: -1, pose: "idle" });
  // where it is in the walk lives in a ref: it changes every tick, the page only needs `view`
  const walk = useRef({ phase: "rest", left: restTicks(), x: 0, frame: 0 });

  useEffect(() => {
    if (!active || reduced()) return;
    const id = setInterval(() => {
      const w = walk.current;
      w.left--;
      let pose = "idle";
      let dir = -1;
      if (w.phase === "rest") {
        pose = w.left % 50 < 2 ? "blink" : "idle";
        if (w.left <= 0) Object.assign(w, { phase: "out", frame: 0 });
      } else if (w.phase === "out" || w.phase === "back") {
        dir = w.phase === "out" ? -1 : 1;
        w.x += -dir * STEP; // x is how far from home it is
        w.frame++;
        pose = WALK[w.frame % 4];
        if (w.phase === "out" && w.x >= REACH) Object.assign(w, { phase: "look", left: 16 });
        if (w.phase === "back" && w.x <= 0) Object.assign(w, { phase: "rest", left: restTicks(), x: 0 });
      } else {
        // looking around at the far end: left, a blink, then turning back
        pose = w.left === 8 ? "blink" : "idle";
        dir = w.left > 8 ? -1 : 1;
        if (w.left <= 0) Object.assign(w, { phase: "back", frame: 0 });
      }
      setView((v) => (v.x === w.x && v.dir === dir && v.pose === pose ? v : { x: w.x, dir, pose }));
    }, TICK);
    return () => clearInterval(id);
  }, [active]);

  return view;
}
