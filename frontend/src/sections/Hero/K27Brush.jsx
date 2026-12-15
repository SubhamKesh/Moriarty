import { useReducedMotion } from "motion/react";
import { LAYERS } from "./logoLayers";
import { T } from "./timeline";
const STROKES = [
  // first 2: the arc, then the base
  { d: "M46 62 C48 40 70 24 92 25 C108 26 112 44 100 60 C82 84 48 110 8 145", at: 0, dur: 0.32 },
  { d: "M26 138 C50 120 78 106 102 96", at: 0.34, dur: 0.18 },
  // K: stem, arm, leg
  { d: "M146 28 C132 70 112 110 98 138", at: 0.62, dur: 0.2 },
  { d: "M126 68 C146 56 166 42 184 28", at: 0.84, dur: 0.14 },
  { d: "M136 68 C148 80 158 90 170 101", at: 0.99, dur: 0.12 },
  // second 2: the arc, then the base
  { d: "M186 55 C188 36 208 22 228 23 C244 24 248 40 236 56 C216 82 184 106 158 125", at: 1.2, dur: 0.32 },
  { d: "M164 122 C196 108 228 92 256 80", at: 1.54, dur: 0.18 },
  // 7: top bar, then the long diagonal
  { d: "M250 27 C275 20 298 14 322 7", at: 1.8, dur: 0.16 },
  { d: "M312 12 Q276 82 234 160", at: 1.97, dur: 0.23 }
];
const STRANDS = [
  [-10, -4, 14, 0.015, 0.9],
  [10, 4, 14, 0, 1.1]
];
const MAIN_W = 24;
const SCALE = T.k27Dur / 2.2;
function K27Brush({ style }) {
  const reduce = useReducedMotion();
  const done = T.k27;
  const end = (STROKES[STROKES.length - 1].at + STROKES[STROKES.length - 1].dur) * SCALE;
  const draw = (s, key, extra) => <path
    key={key}
    d={s.d}
    pathLength={1}
    className="k27-stroke"
    strokeWidth={extra ? extra.w : MAIN_W}
    transform={extra ? `translate(${extra.dx} ${extra.dy})` : void 0}
    style={{
      "--d": `${s.dur * SCALE * (extra ? extra.speed : 1)}s`,
      "--delay": `${done + (s.at + (extra ? extra.shift : 0)) * SCALE}s`
    }}
  />;
  return <svg
    className="logo-layer logo-k27"
    style={style}
    viewBox="0 0 333 166"
    aria-hidden="true"
    focusable="false"
  >
      <defs>
        <mask id="k27-brush" maskUnits="userSpaceOnUse" x="0" y="0" width="333" height="166">
          <g fill="none" stroke="#fff" strokeLinecap="round" strokeLinejoin="round">
            {STROKES.map((s, i) => <g key={i}>
                {draw(s, `m${i}`)}
                {STRANDS.map(([dx, dy, w, shift, speed], j) => draw(s, `s${i}-${j}`, { dx, dy, w, shift, speed }))}
              </g>)}
          </g>
          {
    /* once the last stroke is down, sweep in anything the strokes did not quite reach */
  }
          <rect
    className="k27-finish"
    width="333"
    height="166"
    fill="#fff"
    style={{ "--delay": `${done + end}s`, opacity: reduce ? 1 : void 0 }}
  />
        </mask>
      </defs>
      <image href={LAYERS.k27.src} width="333" height="166" mask="url(#k27-brush)" />
    </svg>;
}
export {
  STROKES,
  K27Brush as default
};
