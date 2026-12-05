import type { CSSProperties } from "react";
import type { Placement } from "./layout";
import { raggedPolygon } from "./paper";

/**
 * Dark overlay used to dim a paper surface while the camera is elsewhere (opacity only).
 * The first clue also gets an `intro` overlay: the entrance animation and the scrubbed master
 * timeline then drive different elements and can never overwrite each other.
 */
function Shade({ intro = false }: { intro?: boolean }) {
  return (
    <>
      <i className="inv-shade" data-shade aria-hidden="true" />
      {intro && <i className="inv-shade" data-intro-shade aria-hidden="true" />}
    </>
  );
}

type Props = { placement: Placement };

/**
 * One piece of evidence. Every variant exposes the same animation hooks:
 *   .inv-ra  (title + date)    revealed when the camera arrives
 *   .inv-rb  (description)     revealed just after
 *   [data-shade]               dims the paper while it is not in focus
 * Keep those class names stable: the timeline targets them.
 */
export default function Evidence({ placement: p }: Props) {
  const { item, kind, index } = p;
  const box: CSSProperties = {
    left: p.cx - p.w / 2,
    top: p.cy - p.h / 2,
    width: p.w,
    height: p.h,
    transform: `rotate(${p.rotate}deg) scale(${p.scale})`,
    zIndex: 10 + index,
  };

  const label = item.label ? <span className="inv-label">{item.label}</span> : null;
  const ra = (
    <div className="inv-ra">
      <h3 className="inv-title">{item.title}</h3>
      <p className="inv-date">{item.date}</p>
    </div>
  );
  const rb = <p className="inv-desc inv-rb">{item.description}</p>;

  return (
    <article className={`inv-card inv-card--${kind}`} data-clue={index} style={box}>
      {kind === "parchment" && (
        <div className="inv-sheet" style={{ clipPath: raggedPolygon(item.id, 3.2, 26) }}>
          {label}
          {ra}
          {rb}
          <Shade intro={index === 0} />
        </div>
      )}

      {kind === "gazette" && (
        <div className="inv-sheet" style={{ clipPath: raggedPolygon(item.id, 1.1, 30) }}>
          <p className="inv-masthead">The Gazette</p>
          <div className="inv-rule" />
          {label}
          {ra}
          {rb}
          <div className="inv-columns" aria-hidden="true" />
          <Shade intro={index === 0} />
        </div>
      )}

      {kind === "envelope" && (
        <>
          <div className="inv-envelope">
            <div className="inv-flap" />
            {label}
            <span className="inv-seal" aria-hidden="true">
              M
            </span>
            <Shade intro={index === 0} />
          </div>
          <div
            className="inv-tag"
            style={{ clipPath: raggedPolygon(`${item.id}-tag`, 2.4, 16) }}
          >
            {ra}
            {rb}
            <Shade intro={index === 0} />
          </div>
        </>
      )}

      {kind === "polaroid" && (
        <>
          <div className="inv-photo-frame">
            <div className="inv-photo">
              {item.image ? (
                <img src={item.image} alt="" loading="lazy" />
              ) : (
                <ManorSketch />
              )}
              <Shade intro={index === 0} />
            </div>
            {label}
            {ra}
            <Shade intro={index === 0} />
          </div>
          <div
            className="inv-note"
            style={{ clipPath: raggedPolygon(`${item.id}-note`, 2.2, 14) }}
          >
            {rb}
            <Shade intro={index === 0} />
          </div>
        </>
      )}

      {kind === "telegram" && (
        <div className="inv-sheet">
          <div className="inv-tele-head">
            <span>Telegraphic</span>
            <span aria-hidden="true">Office · No. 1891</span>
          </div>
          {label}
          {ra}
          {rb}
          <div className="inv-stamp" aria-hidden="true">
            Received
          </div>
          <Shade intro={index === 0} />
        </div>
      )}

      {kind === "certificate" && (
        <div className="inv-sheet">
          <div className="inv-cert-border" aria-hidden="true" />
          {label}
          {ra}
          {rb}
          <span className="inv-medal" aria-hidden="true" />
          <Shade intro={index === 0} />
        </div>
      )}
    </article>
  );
}

/** Default sepia "photograph" of a manor house, drawn with a few SVG shapes. */
function ManorSketch() {
  return (
    <svg viewBox="0 0 300 190" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <linearGradient id="inv-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#cdbd98" />
          <stop offset="1" stopColor="#a89368" />
        </linearGradient>
      </defs>
      <rect width="300" height="190" fill="url(#inv-sky)" />
      <path d="M0 150 Q80 138 150 146 T300 142 V190 H0Z" fill="#4d4130" />
      <g fill="#2f261b">
        <rect x="70" y="70" width="160" height="80" />
        <polygon points="62,72 150,34 238,72" />
        <rect x="104" y="40" width="22" height="40" />
        <rect x="178" y="44" width="18" height="34" />
        <polygon points="40,150 40,92 56,80 72,92 72,150" />
        <polygon points="228,150 228,92 244,80 260,92 260,150" />
      </g>
      <g fill="#cdbd98" opacity="0.75">
        {[88, 112, 136, 160, 184].map((x) => (
          <rect key={x} x={x} y="92" width="9" height="16" />
        ))}
        {[88, 136, 184].map((x) => (
          <rect key={`b${x}`} x={x} y="120" width="9" height="16" />
        ))}
        <rect x="145" y="124" width="12" height="26" />
      </g>
      <g fill="#241d14">
        <circle cx="28" cy="120" r="22" />
        <rect x="26" y="130" width="4" height="22" />
        <circle cx="276" cy="128" r="18" />
      </g>
    </svg>
  );
}
