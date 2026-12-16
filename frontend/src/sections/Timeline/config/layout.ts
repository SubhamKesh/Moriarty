// BOARD LAYOUT CONFIG: how big the investigation board is and where clues go.
// Positions are in "board units" (one unit = one CSS pixel at zoom 1).
//
// You normally do NOT place clues by hand: they are spread automatically in a zigzag along the
// board from the order of src/data/timeline.ts. Use `slotOverrides` to nudge a single clue.
import type { TimelineMode } from "../hooks/useTimelineMode";

export type Rect = { x: number; y: number; width: number; height: number };

export type BoardLayout = {
  /** Size of the whole scene (frame + desk). The final zoom-out fits this into the screen. */
  world: { width: number; height: number };
  /** Wooden frame and the cork area inside it where clues are pinned. */
  frame: Rect;
  cork: Rect;
  card: { width: number; height: number };
  /** Where the pin sits relative to the card centre. */
  pinOffset: { x: number; y: number };
  /** Zigzag runs left to right ("horizontal") or top to bottom ("vertical"). */
  direction: "horizontal" | "vertical";
  /** Space kept free between the cork edge and the cards. */
  padding: number;
  /** Tilt (degrees) cycled across the cards. */
  rotations: number[];
  /** Manual per-clue tweaks, keyed by clue index (0 = first clue). */
  slotOverrides?: Record<number, Partial<{ x: number; y: number; rotate: number }>>;
  /** Extra threads [fromIndex, toIndex] revealed during the final zoom-out. */
  extraLinks: [number, number][];
  /** Decorative extras; switched off on mobile to keep it light. */
  effects: { vignette: boolean; glow: boolean; desk: boolean };
};

export const desktopLayout: BoardLayout = {
  world: { width: 1600, height: 900 },
  frame: { x: 40, y: 30, width: 1520, height: 770 },
  cork: { x: 74, y: 64, width: 1452, height: 702 },
  card: { width: 300, height: 220 },
  pinOffset: { x: 0, y: -96 },
  direction: "horizontal",
  padding: 40,
  rotations: [-3, 2.2, -1.6, 2.8, -2.4, 1.8],
  extraLinks: [
    [0, 2],
    [1, 3],
    [3, 5],
  ],
  effects: { vignette: true, glow: true, desk: true },
};

export const mobileLayout: BoardLayout = {
  world: { width: 900, height: 1900 },
  frame: { x: 20, y: 20, width: 860, height: 1860 },
  cork: { x: 48, y: 48, width: 804, height: 1804 },
  card: { width: 440, height: 300 },
  pinOffset: { x: 0, y: -130 },
  direction: "vertical",
  padding: 30,
  rotations: [-2.5, 2, -1.5, 2.5, -2, 1.5],
  extraLinks: [],
  effects: { vignette: false, glow: false, desk: false },
};

export const getLayout = (mode: TimelineMode): BoardLayout =>
  mode === "mobile" ? mobileLayout : desktopLayout;
