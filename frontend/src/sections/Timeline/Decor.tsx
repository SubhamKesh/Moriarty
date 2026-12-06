import type { BoardLayout } from "./layout";

/** Non-informative paper scraps pinned behind the clues (maps, sketches). Purely decorative. */
export function CorkScraps({ layout }: { layout: BoardLayout }) {
  return (
    <>
      {layout.decor.map((d) => (
        <div
          key={d.id}
          className={`inv-scrap inv-scrap--${d.kind}`}
          aria-hidden="true"
          style={{
            left: d.x - d.w / 2,
            top: d.y - d.h / 2,
            width: d.w,
            height: d.h,
            transform: `rotate(${d.rotate}deg)`,
          }}
        >
          {d.kind === "map" && (
            <svg viewBox="0 0 400 250" preserveAspectRatio="none">
              <g fill="none" stroke="#6b5636" strokeWidth="2" opacity="0.7">
                <path d="M0 60 C80 40 120 110 200 90 S340 40 400 80" />
                <path d="M30 250 C60 170 140 160 170 110 S250 70 280 0" />
                <path d="M0 170 C100 190 200 150 400 190" />
                <path d="M300 250 C320 190 360 160 400 140" />
              </g>
              <g fill="none" stroke="#6b5636" strokeWidth="1" opacity="0.45">
                <path d="M50 20 H120 M60 40 H150 M250 210 H340 M270 228 H360" />
                <rect x="140" y="120" width="40" height="26" />
                <rect x="210" y="150" width="30" height="20" />
              </g>
            </svg>
          )}
          {d.kind === "sketch" && (
            <svg viewBox="0 0 280 300" preserveAspectRatio="xMidYMid meet">
              <g fill="none" stroke="#3b2f20" strokeWidth="2" strokeLinejoin="round">
                <path d="M40 270 V150 L90 110 L140 150 V270 Z" />
                <path d="M140 270 V90 L190 50 L240 90 V270 Z" />
                <path d="M165 50 V20 M190 50 V10 M215 50 V24" />
                <path
                  d="M60 180 H120 M60 210 H120 M165 120 H215 M165 160 H215 M165 200 H215"
                  opacity="0.6"
                />
              </g>
            </svg>
          )}
        </div>
      ))}
    </>
  );
}

/** A lamp on the frame, plus props on the desk below the board. */
export function DeskProps({ layout }: { layout: BoardLayout }) {
  const deskTop = layout.frame.y + layout.frame.h;
  const lampWidth = 190;
  const lampCenterX =
    layout.placements[0]?.cx ?? layout.frame.x + layout.frame.w * 0.2;

  return (
    <div className="inv-fore" aria-hidden="true">
      <div
        className="inv-desk"
        style={{ top: deskTop, height: layout.height - deskTop }}
      />

      <svg
        className="inv-prop"
        style={{
          left: lampCenterX - lampWidth / 2,
          top: layout.frame.y - 60,
        }}
        width={lampWidth}
        height="120"
        viewBox="0 0 190 160"
      >
        <defs>
          <linearGradient id="inv-lampShade" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#0b1410" />
            <stop offset="0.55" stopColor="#233a2c" />
            <stop offset="1" stopColor="#0c1712" />
          </linearGradient>
        </defs>
        <path
          d="M10 130 C10 40 140 30 190 120 L190 150 H10Z"
          fill="url(#inv-lampShade)"
        />
        <rect x="8" y="146" width="182" height="8" fill="#b88a34" />
      </svg>

      {/* Magnifying glass */}
      <svg
        className="inv-prop"
        style={{ left: 380, top: deskTop + 8 }}
        width="260"
        height="120"
        viewBox="0 0 260 120"
      >
        <defs>
          <radialGradient id="inv-glass" cx="0.35" cy="0.3" r="0.8">
            <stop offset="0" stopColor="#d9efe8" stopOpacity="0.55" />
            <stop offset="1" stopColor="#6b8d86" stopOpacity="0.25" />
          </radialGradient>
        </defs>
        <circle
          cx="170"
          cy="56"
          r="46"
          fill="url(#inv-glass)"
          stroke="#b88a34"
          strokeWidth="8"
        />
        <path
          d="M134 90 L40 112"
          stroke="#3b1a14"
          strokeWidth="16"
          strokeLinecap="round"
        />
        <path
          d="M134 90 L100 98"
          stroke="#b88a34"
          strokeWidth="8"
          strokeLinecap="round"
        />
      </svg>

      {/* Leather notebook */}
      <div
        className="inv-prop inv-notebook"
        style={{ left: 1720, top: deskTop + 14, width: 270, height: 92 }}
      />

      {/* Ink bottles */}
      <span
        className="inv-prop inv-ink"
        style={{ left: 2090, top: deskTop + 2, width: 56, height: 80 }}
      />
      <span
        className="inv-prop inv-ink inv-ink--dark"
        style={{ left: 2200, top: deskTop - 18, width: 74, height: 96 }}
      />
    </div>
  );
}
