// Pure layout and camera maths for the investigation board. No DOM, no GSAP, no React.
// Card positions are derived from board fractions and the number of events, so the route adapts
// to any number of clues and to both orientations.

import type { TimelineItem } from "@/data/timeline";
import { BOARD, CAMERA, CARD, DECOR_PINS, THREAD, type BoardMode } from "./config";

export type { BoardMode };
export type Point = { x: number; y: number };

export type CardVariant = "clipping" | "dossier";

export type Placement = {
  index: number;
  item: TimelineItem;
  variant: CardVariant;
  /** Centre of the card in board coordinates. */
  cx: number;
  cy: number;
  /** Unrotated card box (CSS size). */
  w: number;
  h: number;
  rotate: number;
  /** Where this card's evidence pin sits, in board coordinates. */
  pin: Point;
};

export type Thread = {
  id: string;
  d: string;
  /** Point on the middle of the string (used for hollow junction pins). */
  mid: Point;
  junction: boolean;
};

export type BoardLayout = {
  mode: BoardMode;
  width: number;
  height: number;
  placements: Placement[];
  /** threads[i] joins card i to card i + 1: the route the camera follows. */
  threads: Thread[];
  /** Extra strings revealed during the final zoom-out, ending with the loop back to card 1. */
  web: Thread[];
  decor: { id: string; x: number; y: number; rotate: number }[];
};

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const f = (n: number) => n.toFixed(1);
const cyc = <T>(arr: readonly T[], i: number): T => arr[i % arr.length] as T;

/** A string between two pins: nearly taut, with a slight sag in the middle (gravity). */
function string(id: string, a: Point, b: Point, junction: boolean, sagScale = 1): Thread {
  const dist = Math.hypot(b.x - a.x, b.y - a.y);
  const sag = Math.min(THREAD.maxSag, dist * THREAD.sagRatio) * sagScale;
  const c = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 + sag };
  return {
    id,
    d: `M ${f(a.x)} ${f(a.y)} Q ${f(c.x)} ${f(c.y)} ${f(b.x)} ${f(b.y)}`,
    // Quadratic bezier at t = 0.5.
    mid: { x: 0.25 * a.x + 0.5 * c.x + 0.25 * b.x, y: 0.25 * a.y + 0.5 * c.y + 0.25 * b.y },
    junction,
  };
}

/** Pin position: offset from the card centre (fractions of the box), rotated with the card. */
function pinWorld(cx: number, cy: number, w: number, h: number, rotate: number, frac: Point): Point {
  const vx = (frac.x - 0.5) * w;
  const vy = (frac.y - 0.5) * h;
  const a = (rotate * Math.PI) / 180;
  return {
    x: cx + vx * Math.cos(a) - vy * Math.sin(a),
    y: cy + vx * Math.sin(a) + vy * Math.cos(a),
  };
}

export function computeLayout(items: TimelineItem[], mode: BoardMode): BoardLayout {
  const n = items.length;
  const landscape = mode === "landscape";
  const card = CARD[mode];

  let width: number;
  let height: number;
  if (landscape) {
    const B = BOARD.landscape;
    width = B.padX * 2 + card.width + B.stepX * Math.max(0, n - 1);
    height = B.height;
  } else {
    const B = BOARD.portrait;
    width = B.width;
    height = B.padY * 2 + card.height + B.stepY * Math.max(0, n - 1);
  }

  const placements: Placement[] = items.map((item, i) => {
    const rotate = cyc(CARD.rotations, i);
    let cx: number;
    let cy: number;
    let frac: Point;

    if (landscape) {
      const B = BOARD.landscape;
      const top = i % 2 === 0;
      cx = B.padX + card.width / 2 + B.stepX * i + cyc(B.jitterX, i);
      cy = height * (top ? B.rows[0] : B.rows[1]) + cyc(B.jitterY, i);
      // Pins sit on the edge that faces the other row, so strings run through the gap between
      // the rows and never across a card's text.
      frac = { x: 0.5 + cyc(B.pinShiftX, i), y: top ? 0.965 : 0.035 };
    } else {
      const B = BOARD.portrait;
      const left = i % 2 === 0;
      cx = width * (left ? B.cols[0] : B.cols[1]) + cyc(B.jitterX, i);
      cy = B.padY + card.height / 2 + B.stepY * i + cyc(B.jitterY, i);
      frac = { x: left ? 0.975 : 0.025, y: 0.5 + cyc(B.pinShiftY, i) };
    }

    return {
      index: i,
      item,
      variant: i % 2 === 0 ? "clipping" : "dossier",
      cx,
      cy,
      w: card.width,
      h: card.height,
      rotate,
      pin: pinWorld(cx, cy, card.width, card.height, rotate, frac),
    };
  });

  const pinOf = (i: number) => (placements[i] as Placement).pin;

  // The route: one string from each card to the next.
  const threads: Thread[] = [];
  for (let i = 0; i < n - 1; i++) {
    const junction = THREAD.junctionEvery > 0 && i % THREAD.junctionEvery === 0;
    threads.push(string(`t${i}`, pinOf(i), pinOf(i + 1), junction));
  }

  // The web: strings that skip a card, then one long loop from the last card back to the first.
  const web: Thread[] = [];
  if (THREAD.webSkip > 0) {
    for (let i = 0; i + THREAD.webSkip < n; i++) {
      // Bottom-row pins sit on the TOP edge of their cards, so there a string must not sag down
      // into the paper: it is pulled taut (a slight upward bow) instead.
      const bottomRow = landscape && i % 2 === 1;
      web.push(string(`w${i}`, pinOf(i), pinOf(i + THREAD.webSkip), false, bottomRow ? -0.35 : 1));
    }
  }
  // The long loop back to the first card runs through the corridor between the two rows. The
  // narrow two-column phone board has no clear corridor, so it skips the loop.
  if (landscape && n > 2) web.push(string("w-close", pinOf(n - 1), pinOf(0), false));

  const decor = DECOR_PINS[mode].map((p, i) => ({
    id: `d${i}`,
    x: p.x * width,
    y: p.y * height,
    rotate: cyc([-8, 6, -4, 9, -6, 5], i),
  }));

  return { mode, width, height, placements, threads, web, decor };
}

// ---- Camera maths -----------------------------------------------------------------------------

/** Zoom that frames one clue so its text is comfortably readable. */
export function closeZoom(p: Placement, vw: number, camH: number, mode: BoardMode): number {
  const z = Math.min(
    (CAMERA.closeWidthFrac[mode] * vw) / p.w,
    (CAMERA.closeHeightFrac * camH) / p.h,
  );
  return clamp(z, CAMERA.minZoom, CAMERA.maxZoom);
}

/** Zoom that fits the whole board in the camera. */
export function fitZoom(layout: BoardLayout, vw: number, camH: number): number {
  return Math.min(vw / layout.width, camH / layout.height) * CAMERA.fitMargin;
}

/**
 * Board point the camera centres on while a card is in focus. Even and odd cards are nudged to
 * opposite sides so the card sits slightly left, then slightly right, of centre: the zigzag.
 */
export function focusCenter(p: Placement, zoom: number, vw: number, mode: BoardMode): Point {
  const off = mode === "landscape" ? (CAMERA.focusOffsetX * vw) / zoom : 0;
  return { x: p.cx + (p.index % 2 === 0 ? off : -off), y: p.cy };
}

export const boardCenter = (layout: BoardLayout): Point => ({
  x: layout.width / 2,
  y: layout.height / 2,
});
