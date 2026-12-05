// Pure layout + camera math for the investigation board. No DOM, no GSAP.
//
// The board is a fixed "world" measured in CSS pixels at close-up size (1 world px = 1 css px
// when the camera is zoomed on a clue). Zooming OUT only ever shrinks the layer, so text stays
// crisp in the close-ups. All positions below are world coordinates.

import { EVIDENCE_KINDS, type EvidenceKind, type TimelineItem } from "@/data/timeline";

export type BoardMode = "landscape" | "portrait";

type Point = { x: number; y: number };
type Rect = { x: number; y: number; w: number; h: number };

export type Placement = {
  index: number;
  item: TimelineItem;
  kind: EvidenceKind;
  /** Centre of the card in world coordinates. */
  cx: number;
  cy: number;
  /** Unscaled card box (CSS size). */
  w: number;
  h: number;
  /** Extra shrink for crowded boards (many clues). */
  scale: number;
  rotate: number;
  /** Where the brass pin sits, in world coordinates. */
  pin: Point;
};

export type Thread = { d: string };

export type BoardLayout = {
  mode: BoardMode;
  width: number;
  height: number;
  frame: Rect & { t: number };
  cork: Rect;
  placements: Placement[];
  /** threads[i] joins placement i to placement i + 1. */
  threads: Thread[];
  /** Final loop from the last clue back to the first, drawn during the zoom-out. */
  closing: Thread | null;
  /** Static decorative paper scraps on the cork (never read by the animation). */
  decor: {
    id: string;
    kind: "map" | "sketch" | "note";
    x: number;
    y: number;
    w: number;
    h: number;
    rotate: number;
  }[];
  hasDesk: boolean;
};

/** Base card boxes and pin positions (fractions of the box) per evidence kind. */
export const CARD_BASE: Record<EvidenceKind, { w: number; h: number; pin: Point }> = {
  parchment: { w: 400, h: 340, pin: { x: 0.86, y: 0.09 } },
  gazette: { w: 470, h: 340, pin: { x: 0.62, y: 0.06 } },
  envelope: { w: 480, h: 340, pin: { x: 0.56, y: 0.12 } },
  polaroid: { w: 340, h: 410, pin: { x: 0.5, y: 0.05 } },
  telegram: { w: 520, h: 340, pin: { x: 0.5, y: 0.07 } },
  certificate: { w: 440, h: 350, pin: { x: 0.5, y: 0.06 } },
};

// Deterministic "hand placed" variation so the board never looks like a grid.
const ROTATIONS = [-3, 2.2, -1.6, 2.8, -2.4, 1.5, -1, 2];
const Y_JITTER = [0, -26, 22, -12, 30, -20, 12, -28];
const X_JITTER = [8, -14, 12, -8, 14, -12, 6, -10];

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export function resolveKind(item: TimelineItem, index: number): EvidenceKind {
  return item.kind ?? EVIDENCE_KINDS[index % EVIDENCE_KINDS.length];
}

/** Thread between two pins: nearly taut, with a slight sag in the middle (gravity). */
function sagging(a: Point, b: Point): Thread {
  const dist = Math.hypot(b.x - a.x, b.y - a.y);
  const sag = Math.min(46, dist * 0.04);
  const f = (n: number) => n.toFixed(1);
  return {
    d: `M ${f(a.x)} ${f(a.y)} Q ${f((a.x + b.x) / 2)} ${f((a.y + b.y) / 2 + sag)} ${f(b.x)} ${f(b.y)}`,
  };
}

function pinWorld(
  p: { cx: number; cy: number; w: number; h: number; scale: number; rotate: number },
  frac: Point,
): Point {
  // Vector from the card centre to the pin, scaled and rotated with the card.
  const vx = (frac.x - 0.5) * p.w * p.scale;
  const vy = (frac.y - 0.5) * p.h * p.scale;
  const a = (p.rotate * Math.PI) / 180;
  return {
    x: p.cx + vx * Math.cos(a) - vy * Math.sin(a),
    y: p.cy + vx * Math.sin(a) + vy * Math.cos(a),
  };
}

export function computeLayout(items: TimelineItem[], mode: BoardMode): BoardLayout {
  const n = items.length;
  const landscape = mode === "landscape";

  // ---- Board geometry -------------------------------------------------------------------
  const STEP_Y = 340; // portrait: vertical distance between consecutive clues
  const portraitCorkH = Math.max(1, n - 1) * STEP_Y + 640;

  const width = landscape ? 2600 : 1500;
  const frameT = 46;
  const frame = landscape
    ? { x: 90, y: 60, w: 2420, h: 1270, t: frameT }
    : { x: 40, y: 54, w: 1420, h: portraitCorkH + frameT * 2, t: frameT };
  const cork: Rect = {
    x: frame.x + frameT,
    y: frame.y + frameT,
    w: frame.w - frameT * 2,
    h: frame.h - frameT * 2,
  };
  const height = landscape ? 1450 : frame.y + frame.h + 54;

  // ---- Card positions -------------------------------------------------------------------
  const kinds = items.map(resolveKind);
  const maxW = Math.max(...kinds.map((k) => CARD_BASE[k].w));
  let scale = 1;
  let step = 0;
  let left = 0;

  if (landscape) {
    const padX = 100;
    const estimate = n > 1 ? (cork.w - 2 * padX - maxW) / (n - 1) : cork.w;
    // Shrink cards when many clues would otherwise overlap within the same row.
    scale = clamp((2 * estimate - 50) / maxW, 0.55, 1);
    left = cork.x + padX + (CARD_BASE[kinds[0]].w * scale) / 2;
    const right = cork.x + cork.w - padX - (CARD_BASE[kinds[n - 1]].w * scale) / 2;
    step = n > 1 ? (right - left) / (n - 1) : 0;
  }

  const placements: Placement[] = items.map((item, i) => {
    const kind = kinds[i];
    const base = CARD_BASE[kind];
    const rotate = ROTATIONS[i % ROTATIONS.length];
    const up = i % 2 === 0;

    const cx = landscape
      ? left + step * i + X_JITTER[i % X_JITTER.length]
      : (up ? cork.x + cork.w * 0.3 : cork.x + cork.w * 0.7) +
        X_JITTER[i % X_JITTER.length];
    const cy = landscape
      ? (up ? cork.y + cork.h * 0.27 : cork.y + cork.h * 0.73) +
        Y_JITTER[i % Y_JITTER.length]
      : cork.y + 300 + i * STEP_Y + Y_JITTER[i % Y_JITTER.length] * 0.5;

    const geom = { cx, cy, w: base.w, h: base.h, scale, rotate };
    return { index: i, item, kind, ...geom, pin: pinWorld(geom, base.pin) };
  });

  // ---- Threads --------------------------------------------------------------------------
  const threads: Thread[] = [];
  for (let i = 0; i < n - 1; i++)
    threads.push(sagging(placements[i].pin, placements[i + 1].pin));

  let closing: Thread | null = null;
  if (n > 2) {
    const a = placements[n - 1].pin;
    const b = placements[0].pin;
    if (landscape) {
      // Route the loop through the empty corridor between the two rows.
      const y = cork.y + cork.h * 0.5;
      closing = {
        d: `M ${a.x} ${a.y} C ${a.x - 300} ${y + 80}, ${b.x + 360} ${y - 90}, ${b.x} ${b.y}`,
      };
    } else {
      // Hug the left edge of the cork so the loop avoids the clue text.
      const x = cork.x + 36;
      closing = {
        d: `M ${a.x} ${a.y} C ${x} ${a.y + 60}, ${x} ${b.y - 60}, ${b.x} ${b.y}`,
      };
    }
  }

  const decor: BoardLayout["decor"] = landscape
    ? [
        { id: "d-map", kind: "map", x: 560, y: 1190, w: 400, h: 250, rotate: -5 },
        { id: "d-sketch", kind: "sketch", x: 1240, y: 1205, w: 280, h: 300, rotate: 3 },
        { id: "d-note", kind: "note", x: 1900, y: 1215, w: 230, h: 130, rotate: -4 },
      ]
    : [];

  return {
    mode,
    width,
    height,
    frame,
    cork,
    placements,
    threads,
    closing,
    decor,
    hasDesk: landscape,
  };
}

// ---- Camera math ------------------------------------------------------------------------

/**
 * Zoom that frames one clue. The clue should fill roughly half the viewport width (most of the
 * width on portrait phones) without exceeding ~70% of the camera height. Capped so text is never
 * rasterised far above its native size.
 */
export function closeZoom(
  p: Placement,
  vw: number,
  camH: number,
  mode: BoardMode,
): number {
  const wFrac = mode === "portrait" ? 0.86 : 0.5;
  const z = Math.min((wFrac * vw) / (p.w * p.scale), (0.7 * camH) / (p.h * p.scale));
  return clamp(z, 0.4, 1.4);
}

/** Zoom that fits the whole board in the camera with a little breathing room. */
export function fitZoom(layout: BoardLayout, vw: number, camH: number): number {
  return Math.min(vw / layout.width, camH / layout.height) * 0.97;
}

export const boardCenter = (layout: BoardLayout): Point => ({
  x: layout.width / 2,
  y: layout.height / 2,
});
