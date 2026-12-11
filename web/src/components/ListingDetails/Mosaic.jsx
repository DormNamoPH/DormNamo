import Icon from "../Icon/Icon.jsx";

// How many tiles the mosaic draws: one big picture and up to four beside it. More than five
// photos stay behind "Show all photos" rather than making the tiles too small to read.
const TILES = 5;

// The photos of one listing, laid out as one big picture with the rest beside it. Every tile
// opens the viewer at that photo, so the small ones are worth tapping.
export default function Mosaic({ listing: h, shots, onOpen }) {
  const shown = shots.slice(0, TILES);
  if (!shown.length) return null;

  return (
    <div className={`ld-mos ld-mos-${shown.length}`}>
      {shown.map((s, i) => (
        <button
          key={s.key}
          className="ld-tile"
          type="button"
          aria-label={`Photo ${i + 1} of ${shots.length}: ${s.alt}`}
          onClick={() => onOpen(i)}
        >
          <img src={s.src} width={s.width} height={s.height} alt="" loading={i ? "lazy" : "eager"} decoding="async" />
          {/* the first tile carries the labels; repeating them on every tile is noise */}
          {i === 0 && (
            <span className="ld-badges">
              <span className="ld-badge ld-badge-type">{h.t}</span>
              {s.area && <span className="ld-badge ld-badge-area">Area photo · not this dorm</span>}
              {s.sample && <span className="ld-badge ld-badge-area">Example room · not this dorm</span>}
            </span>
          )}
        </button>
      ))}

      <button className="ld-all" type="button" onClick={() => onOpen(0)}>
        <Icon name="grid" />
        {shots.length > TILES ? `Show all ${shots.length} photos` : "Show photos"}
      </button>
    </div>
  );
}
