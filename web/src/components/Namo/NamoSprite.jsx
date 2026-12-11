import { NAMO } from "../../lib/namo.js";

// Namo in one pose (lib/namo.js), drawn crisp at any size. Decorative unless given a label.
// `flip` turns Namo to face left; the walking poses look right.
export default function NamoSprite({ pose = "idle", size = 48, flip = false, label }) {
  return (
    <svg
      className={flip ? "nm-sprite nm-flip" : "nm-sprite"}
      width={size}
      height={Math.round((size * 17) / 16)}
      viewBox="0 0 16 17"
      shapeRendering="crispEdges"
      {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true, focusable: "false" })}
    >
      {NAMO[pose].map((p) => (
        <path key={p.fill} fill={p.fill} d={p.d} />
      ))}
    </svg>
  );
}
