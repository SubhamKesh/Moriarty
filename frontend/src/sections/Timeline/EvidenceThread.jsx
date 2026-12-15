import { THREAD } from "./config";
const PL = THREAD.pathLength;
const GL = THREAD.glowLength;
function EvidenceThread({ thread }) {
  const laid = { strokeDasharray: PL, strokeDashoffset: PL };
  const parked = { strokeDasharray: `${GL} ${PL}`, strokeDashoffset: GL };
  return <g data-thread={thread.id}>
      <path className="tc-thread" d={thread.d} pathLength={PL} style={laid} />
      <path className="tc-glow tc-glow--halo" d={thread.d} pathLength={PL} style={parked} />
      <path className="tc-glow tc-glow--core" d={thread.d} pathLength={PL} style={parked} />
      {thread.junction && <circle
    className="tc-junction"
    cx={thread.mid.x}
    cy={thread.mid.y}
    r={THREAD.junctionRadius}
  />}
    </g>;
}
export {
  EvidenceThread as default
};
