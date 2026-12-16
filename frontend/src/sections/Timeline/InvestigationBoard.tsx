import type { CSSProperties } from "react";
import { THREAD } from "./config";
import EvidenceThread from "./EvidenceThread";
import type { BoardLayout } from "./layout";
import TimelineCard from "./TimelineCard";

/** Outline map pin, drawn once and reused for the scattered decoration. */
const MAP_PIN =
  "M12 2C6.5 2 3 6 3 10.5C3 17 12 31 12 31C12 31 21 17 21 10.5C21 6 17.5 2 12 2Z";

/**
 * Everything the camera moves, in ONE coordinate system (board pixels):
 * cards (real HTML in an ordered list), then a single SVG layer for strings, pins and decoration.
 * The camera hook applies a single transform to `.tc-board`; nothing in here moves on its own.
 */
export default function InvestigationBoard({ layout }: { layout: BoardLayout }) {
  const { width, height, placements, threads, web, decor, mode } = layout;
  const R = THREAD.pinRadius;

  return (
    <div className="tc-board" data-mode={mode} style={{ width, height }}>
      <ol className="tc-cards">
        {placements.map((p) => {
          const style: CSSProperties = {
            left: p.cx - p.w / 2,
            top: p.cy - p.h / 2,
            width: p.w,
            minHeight: p.h,
            transform: `rotate(${p.rotate}deg)`,
            zIndex: 10 + p.index,
          };
          return (
            <TimelineCard
              key={p.item.id}
              item={p.item}
              index={p.index}
              variant={p.variant}
              style={style}
            />
          );
        })}
      </ol>

      <svg
        className="tc-svg"
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        aria-hidden="true"
        focusable="false"
      >
        <defs>
          <symbol id="tc-map-pin" viewBox="0 0 24 33" overflow="visible">
            <path d={MAP_PIN} />
            <circle cx="12" cy="10.5" r="3.4" />
          </symbol>
        </defs>

        {decor.map((d) => (
          <use
            key={d.id}
            className="tc-map-pin"
            href="#tc-map-pin"
            width="26"
            height="36"
            transform={`translate(${d.x - 13} ${d.y - 18}) rotate(${d.rotate} 13 18)`}
          />
        ))}

        {[...threads, ...web].map((t) => (
          <EvidenceThread key={t.id} thread={t} />
        ))}

        {placements.map((p) => (
          <g key={p.item.id} transform={`translate(${p.pin.x.toFixed(1)} ${p.pin.y.toFixed(1)})`}>
            <g className="tc-pin" data-pin={p.index}>
              <circle r={R} />
              <circle className="tc-pin-shine" cx={-R * 0.32} cy={-R * 0.32} r={R * 0.3} />
            </g>
          </g>
        ))}
      </svg>
    </div>
  );
}
