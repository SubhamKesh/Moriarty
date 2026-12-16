import { THREAD } from "./config";
import type { Thread } from "./layout";

const PL = THREAD.pathLength;
const GL = THREAD.glowLength;

/**
 * One burgundy string plus the amber comet that can run along it. The camera hook animates only
 * `stroke-dashoffset` on these paths (they are drawn with pathLength = THREAD.pathLength).
 *   .tc-thread  the string itself, hidden until it is laid
 *   .tc-glow    halo + core of the comet, parked off the start of the path until it runs
 *   .tc-junction  optional hollow pin on the middle of the string
 */
export default function EvidenceThread({ thread }: { thread: Thread }) {
  const laid = { strokeDasharray: PL, strokeDashoffset: PL };
  const parked = { strokeDasharray: `${GL} ${PL}`, strokeDashoffset: GL };
  return (
    <g data-thread={thread.id}>
      <path className="tc-thread" d={thread.d} pathLength={PL} style={laid} />
      <path className="tc-glow tc-glow--halo" d={thread.d} pathLength={PL} style={parked} />
      <path className="tc-glow tc-glow--core" d={thread.d} pathLength={PL} style={parked} />
      {thread.junction && (
        <circle
          className="tc-junction"
          cx={thread.mid.x}
          cy={thread.mid.y}
          r={THREAD.junctionRadius}
        />
      )}
    </g>
  );
}
