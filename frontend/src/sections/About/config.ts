import type { CSSProperties } from "react";
import type { PieceName } from "./assets/pieces";

/** The paragraph that gets typed. Edit here. */
export const ABOUT_TEXT =
  "Ah, how delightful. Another gathering of brilliant minds, each convinced they possess the intellect to outwit the game. You see, every great mystery is merely a puzzle waiting for someone clever enough to solve it, and every great invention begins with a question foolish minds dare not ask. I have spent considerable time arranging the pieces, setting the stage, and weaving together a game where logic, ingenuity, and collaboration will determine who rises above the rest. But do not mistake this for a mere competition; it is an experiment, a battle of intellects, where ideas are your weapons and innovation your greatest advantage. The clues are scattered, the stakes are set, and the game is already in motion. Now, gentlemen and ladies, shall we see whether you are truly as brilliant as you believe? The game is on.";

// ================================================================================================
// ANIMATION KNOBS. Everything tunable lives here; about.css reads these as CSS variables.
// Times are milliseconds unless the name says Sec. Nothing here costs anything at runtime beyond
// what is animated (only transform / opacity), so changing numbers cannot make it heavier
// except: bigger bloom/web sizes = bigger images to paint.
// ================================================================================================
export const ABOUT_CONFIG = {
  /** Share of the section (0 to 1) that must be on screen before everything starts. */
  startAt: 0.3,

  typewriter: {
    /** Wait after the section triggers, so the blood and Moriarty land first. */
    startDelayMs: 600,
    /** Typing speed. 150 = quite fast, 80 = relaxed, 250 = machine gun. */
    charsPerSecond: 150,
    /** 0 = metronome, 1 = very uneven keystrokes. */
    jitter: 0.35,
    /** Extra rest after punctuation, on top of the normal keystroke time. */
    pauseMs: { comma: 50, sentence: 140 },
    /** Caret blink period; keepCaret = keep blinking after the last letter. */
    caretBlinkMs: 520,
    keepCaret: true,
  },

  bloom: {
    /** Delay from trigger. */
    delayMs: 0,
    durationMs: 950,
    /** Starts this small (1 = full size) and blooms out with a little overshoot. */
    startScale: 0.12,
    startRotateDeg: -10,
    /** Final opacity of the blood. */
    opacity: 0.95,
    /** Diameter of the splatter relative to the figure's height. Bigger = more paint area. */
    sizeVsFigure: 2.2,
    /** The thin spray of droplets lags a little and flies out further. */
    sprayDelayMs: 90,
    sprayDurationMs: 1150,
    sprayStartScale: 0.35,
  },

  figure: {
    /** Moriarty rises into the blood after this delay. */
    delayMs: 380,
    durationMs: 800,
    /** Starts this far below his final position (% of his height) and slightly smaller. */
    riseFromPercent: 16,
    startScale: 0.94,
    /** Height = clamp(min px, vw, max px). Phone below 768px, desktop above. */
    height: {
      mobile: { min: 200, vw: 56, max: 300 },
      desktop: { min: 300, vw: 34, max: 480 },
    },
    /** Distance from the right edge of the section, in vw. */
    rightVw: 1.5,
  },

  /** Quarter spider web in the bottom-right corner. */
  web: {
    sizeVsFigure: 1.8,
    opacity: 0.3,
    /** Gentle sway in degrees (0 = static) and one sway cycle in seconds. */
    swayDeg: 1.2,
    swaySec: 10,
  },

  /** Rotating colour / paper tweaks live in about.css (--ab-paper, --ab-ink, --ab-piece). */

  /** Weak devices (4 cores or fewer, 4 GB or less, or data-saver). */
  lite: {
    /** How many floating chess pieces to keep. */
    floaters: 3,
    /** false = pieces and web stay still (no infinite animations at all). */
    animateFloaters: false,
    bloomSizeVsFigure: 1.6,
    /** Skip the spray layer. */
    spray: false,
  },
};

export type Floater = {
  piece: PieceName;
  /** Position inside the bottom-right zone, in % from its left / top edge. */
  x: number;
  y: number;
  /** Size in px (scaled down a little on phones). */
  size: number;
  /** Resting rotation. */
  rotate: number;
  /** Float distance (px) and wobble (deg) either side of rest. */
  drift: number;
  tilt: number;
  /** One float cycle, and a head start offset, in seconds. */
  durationSec: number;
  delaySec: number;
  /** Final opacity. */
  opacity: number;
};

/** Chess pieces drifting in the bottom-right zone (the zone is ~2.2 figure-heights wide). */
export const FLOATERS: Floater[] = [
  { piece: "king", x: 6, y: 20, size: 58, rotate: -12, drift: 12, tilt: 5, durationSec: 8.5, delaySec: -1, opacity: 0.55 },
  { piece: "knight", x: 40, y: 46, size: 60, rotate: 9, drift: 15, tilt: 6, durationSec: 10, delaySec: -4, opacity: 0.5 },
  { piece: "pawn", x: 24, y: 74, size: 36, rotate: -6, drift: 9, tilt: 7, durationSec: 7, delaySec: -2, opacity: 0.45 },
  { piece: "queen", x: 30, y: 4, size: 50, rotate: 14, drift: 13, tilt: 4, durationSec: 11, delaySec: -6, opacity: 0.4 },
  { piece: "rook", x: 6, y: 58, size: 42, rotate: -8, drift: 10, tilt: 5, durationSec: 9, delaySec: -3, opacity: 0.4 },
  { piece: "bishop", x: 54, y: 16, size: 40, rotate: 7, drift: 11, tilt: 6, durationSec: 12, delaySec: -5, opacity: 0.35 },
];

type Nav = Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };

/** Same idea as the timeline's detectLite(), kept local so this folder stands alone. */
export function detectLite(): boolean {
  if (typeof navigator === "undefined") return false;
  const n = navigator as Nav;
  return (n.hardwareConcurrency ?? 8) <= 4 || (n.deviceMemory ?? 8) <= 4 || n.connection?.saveData === true;
}

const clampCss = (h: { min: number; vw: number; max: number }) => `clamp(${h.min}px, ${h.vw}vw, ${h.max}px)`;

/** Turns the knobs into CSS variables on the section. */
export function aboutCssVars(lite: boolean): CSSProperties {
  const c = ABOUT_CONFIG;
  const vars: Record<string, string | number> = {
    "--ab-fig-h-m": clampCss(c.figure.height.mobile),
    "--ab-fig-h-d": clampCss(c.figure.height.desktop),
    "--ab-fig-right": `${c.figure.rightVw}vw`,
    "--ab-fig-delay": `${c.figure.delayMs}ms`,
    "--ab-fig-ms": `${c.figure.durationMs}ms`,
    "--ab-rise": `${c.figure.riseFromPercent}%`,
    "--ab-fig-from": c.figure.startScale,
    "--ab-bloom-delay": `${c.bloom.delayMs}ms`,
    "--ab-bloom-ms": `${c.bloom.durationMs}ms`,
    "--ab-bloom-from": c.bloom.startScale,
    "--ab-bloom-rot": `${c.bloom.startRotateDeg}deg`,
    "--ab-bloom-op": c.bloom.opacity,
    "--ab-bloom-size": lite ? c.lite.bloomSizeVsFigure : c.bloom.sizeVsFigure,
    "--ab-spray-delay": `${c.bloom.sprayDelayMs}ms`,
    "--ab-spray-ms": `${c.bloom.sprayDurationMs}ms`,
    "--ab-spray-from": c.bloom.sprayStartScale,
    "--ab-web-size": c.web.sizeVsFigure,
    "--ab-web-op": c.web.opacity,
    "--ab-web-sway": `${c.web.swayDeg}deg`,
    "--ab-web-sway-sec": `${c.web.swaySec}s`,
    "--ab-caret-blink": `${c.typewriter.caretBlinkMs}ms`,
  };
  return vars as CSSProperties;
}
