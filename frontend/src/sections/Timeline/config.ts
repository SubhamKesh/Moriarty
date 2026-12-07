// ============================================================================================
// Every tunable value for the investigation-board timeline lives in this one file.
// Layout maths is in layout.ts, motion in useBoardCamera.ts, markup in the *.tsx files.
// Nothing else needs editing to retune the look or the feel.
// ============================================================================================

export type BoardMode = "landscape" | "portrait";

// ---- Colours --------------------------------------------------------------------------------
// Written to the section as CSS variables (see cssVars below), so timeline.css never hard-codes
// a colour. `board` reuses the site's own `--color-board` token when it exists.
export const COLORS = {
  board: "var(--color-board, #0a0807)",
  paperHi: "#ecdfba", // aged ivory, top of the sheet
  paperLo: "#dccb9b", // yellowed, bottom of the sheet
  paperEdge: "rgba(122, 86, 34, 0.26)", // sepia stain creeping in from the edges
  ink: "#2b2118",
  inkSoft: "#6a5844",
  thread: "#8c1c2b", // burgundy string
  amber: "#ffb340", // glow halo
  amberCore: "#ffe3a6", // glow core
  pin: "#1d1612",
  pinHighlight: "#7a6a58",
  junction: "#b5aa9a",
  mapPin: "#efe6d0",
} as const;

/** CSS custom properties for the section root: --tc-board, --tc-paper-hi, ... */
export function cssVars(): Record<string, string> {
  const kebab = (s: string) => s.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);
  return Object.fromEntries(Object.entries(COLORS).map(([k, v]) => [`--tc-${kebab(k)}`, v]));
}

// ---- Board (the world the camera moves around) ----------------------------------------------
// All sizes are CSS pixels at close-up scale (zoom 1). The camera only ever scales the whole
// board, so text stays crisp while focused.
export const BOARD = {
  landscape: {
    height: 1300,
    padX: 250, // empty margin left of the first card and right of the last
    stepX: 330, // horizontal distance between consecutive cards (same-row cards are 2 steps apart)
    rows: [0.27, 0.73], // card centre heights as a fraction of the board: top row, bottom row
    jitterX: [-18, 22, -10, 26, -22, 14, -16, 20],
    jitterY: [-14, 18, 10, -20, 16, -8, 12, -18],
    pinShiftX: [-0.1, 0.12, 0.06, -0.12, 0.1, -0.06, 0.12, -0.1], // pin position along the edge
  },
  portrait: {
    width: 880,
    padY: 190,
    stepY: 200, // vertical distance between consecutive cards (columns alternate, so cards may overlap in height)
    cols: [0.27, 0.73], // card centres as a fraction of the width: left column, right column
    jitterX: [-6, 8, -4, 10, -8, 6, -6, 8],
    jitterY: [-10, 12, 6, -12, 10, -6, 8, -10],
    pinShiftY: [0.04, -0.06, 0.08, -0.04, 0.06, -0.08, 0.04, -0.06],
  },
} as const;

// ---- Cards ----------------------------------------------------------------------------------
export const CARD = {
  landscape: { width: 460, height: 290 }, // height is nominal: the paper may grow with long text
  portrait: { width: 360, height: 330 },
  rotations: [-2.6, 1.8, -1.2, 2.4, -2.0, 1.4, -0.8, 2.1], // degrees, cycled
} as const;

// ---- Threads, pins and the amber glow -------------------------------------------------------
export const THREAD = {
  /** Must match `pathLength` on the SVG paths: dash maths is done in these units. */
  pathLength: 1000,
  width: 3,
  /** Gravity sag in the middle of a string: fraction of its length, capped at `maxSag` px. */
  sagRatio: 0.05,
  maxSag: 34,
  /** Length of the travelling amber comet, in path-length units (of 1000). */
  glowLength: 46,
  glowWidth: 3,
  haloWidth: 10,
  haloOpacity: 0.28,
  pinRadius: 11,
  junctionRadius: 7,
  /** A hollow junction pin sits on the middle of every Nth main thread (0 = none). */
  junctionEvery: 2,
  /** Extra strings drawn during the final zoom-out: card i to card i + this (0 = none). */
  webSkip: 2,
} as const;

/** Outline map-pin icons scattered round the edges of the board (fractions of the board). */
export const DECOR_PINS = {
  landscape: [
    { x: 0.035, y: 0.12 },
    { x: 0.06, y: 0.84 },
    { x: 0.5, y: 0.035 },
    { x: 0.58, y: 0.965 },
    { x: 0.95, y: 0.16 },
    { x: 0.965, y: 0.88 },
  ],
  portrait: [
    { x: 0.05, y: 0.03 },
    { x: 0.95, y: 0.04 },
    { x: 0.05, y: 0.97 },
    { x: 0.94, y: 0.96 },
  ],
} as const;

// ---- Camera ---------------------------------------------------------------------------------
export const CAMERA = {
  /** How much of the viewport width a focused card should fill. */
  closeWidthFrac: { landscape: 0.46, portrait: 0.86 },
  /** ...and the most of the viewport height it may fill. */
  closeHeightFrac: 0.7,
  minZoom: 0.3,
  maxZoom: 1.25,
  /** Zoom multiplier at the mid-point of a journey between clues (<1 = pull back a little). */
  travelDip: 0.86,
  /** Alternate the focused card slightly left / right of centre (fraction of viewport width). */
  focusOffsetX: 0.05,
  /** Breathing room around the final overview (1 = board touches the viewport edge). */
  fitMargin: 0.95,
} as const;

// ---- Timing (timeline units; scroll length is derived from them via SCROLL) -----------------
export const TIMING = {
  firstDwell: 0.25, // rest on the first clue before the camera moves
  travel: 0.85, // camera journey between two clues
  dwell: 0.45, // rest on a clue after arriving
  lastDwell: 0.3, // shorter rest on the last clue before the zoom-out
  zoomOut: 1.8, // pull-back to the whole board
  finalHold: 0.3, // rest on the finished board
  threadDraw: 0.55, // a string being laid between two pins
  glowTravel: 0.7, // amber comet running along a string
  webStagger: 0.22, // delay between the extra strings during the zoom-out
} as const;

// ---- Scroll ---------------------------------------------------------------------------------
export const SCROLL = {
  /** Viewport heights of scrolling per timeline unit. Smaller = snappier. */
  screensPerUnit: 0.42,
  /** Multiplier on the scroll length for low-end devices. */
  liteFactor: 0.8,
  /** GSAP scrub smoothing in seconds (0.5 to 0.8 feels cinematic). */
  scrub: 0.6,
  liteScrub: 0.3,
  /**
   * When scrolling stops, ease to the nearest clue. Stopping more than halfway to the next clue
   * finishes the move; less goes back. Wheel and touch are never intercepted.
   */
  snap: { duration: { min: 0.25, max: 0.8 }, delay: 0.1, ease: "power1.inOut" },
  anticipatePin: 1,
} as const;

// ---- Focus & reveal -------------------------------------------------------------------------
export const FOCUS = {
  upcomingOpacity: 0.38, // cards the camera has not reached yet
  visitedOpacity: 0.62, // cards the camera has left
  /** Phones: fade the descriptions out in the overview so titles and dates stay legible. */
  hideDescriptionInPortraitOverview: true,
} as const;
