import type { BoardLayout } from "./layout";
import BrassPin from "./BrassPin";
import Evidence from "./Evidence";
import { CorkScraps, DeskProps } from "./Decor";

type Props = { layout: BoardLayout };

/**
 * The whole investigation board in world coordinates: wall, wooden frame, cork, evidence,
 * red thread (SVG) and brass pins. It is a plain, static tree: all motion is applied to
 * `.inv-board` and its descendants by the GSAP timeline, never through React state.
 */
export default function Board({ layout }: Props) {
  const { width, height, frame, cork, placements, threads, closing } = layout;

  return (
    <div className="inv-board" style={{ width, height }}>
      <div className="inv-wall" />
      <div
        className="inv-frame"
        style={{ left: frame.x, top: frame.y, width: frame.w, height: frame.h }}
      />
      <div
        className="inv-cork"
        style={{ left: cork.x, top: cork.y, width: cork.w, height: cork.h }}
      />

      <CorkScraps layout={layout} />

      {/* The closing loop runs BEHIND the paper so it never crosses any text. */}
      {closing && (
        <svg
          className="inv-threads inv-threads--back"
          width={width}
          height={height}
          viewBox={`0 0 ${width} ${height}`}
          aria-hidden="true"
        >
          <g className="inv-thread-layer" data-seg="closing">
            <path
              className="inv-thread-shadow"
              d={closing.d}
              pathLength={1000}
              transform="translate(3 6)"
            />
            <path
              className="inv-thread inv-thread--closing"
              d={closing.d}
              pathLength={1000}
            />
          </g>
        </svg>
      )}

      {placements.map((p) => (
        <Evidence key={p.item.id} placement={p} />
      ))}

      {/* pathLength=1000 lets the timeline animate stroke-dashoffset 1000 -> 0 without measuring paths */}
      <svg
        className="inv-threads"
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        aria-hidden="true"
      >
        <g className="inv-thread-layer">
          {threads.map((t, i) => (
            <g key={i} data-seg={i}>
              <path
                className="inv-thread-shadow"
                d={t.d}
                pathLength={1000}
                transform="translate(3 6)"
              />
              <path className="inv-thread" d={t.d} pathLength={1000} />
            </g>
          ))}
        </g>
      </svg>

      {placements.map((p) => (
        <BrassPin key={p.item.id} index={p.index} x={p.pin.x} y={p.pin.y} />
      ))}

      {layout.hasDesk && <DeskProps layout={layout} />}
    </div>
  );
}
