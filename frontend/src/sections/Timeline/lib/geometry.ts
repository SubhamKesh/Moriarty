// Pure maths for the board: where clues sit, where threads run, how the camera frames things.
// No DOM and no GSAP in here, so it is easy to reason about and to test.
import type { BoardLayout } from "../config/layout";
import { visualConfig } from "../config/visual";

export type Point = { x: number; y: number };
export type Slot = Point & { rotate: number };
export type ThreadSegment = { index: number; d: string };
export type ExtraLink = { key: string; from: number; to: number; d: string };

export type BoardGeometry = {
  slots: Slot[];
  pins: Point[];
  /** segments[k] joins clue k to clue k+1, so it is the thread that "arrives" at clue k+1. */
  segments: ThreadSegment[];
  extras: ExtraLink[];
};

/** Spread `count` clues in a zigzag along the board and apply any manual overrides. */
export function buildSlots(count: number, layout: BoardLayout): Slot[] {
  const { cork, card, padding, direction, rotations, slotOverrides } = layout;
  const horizontal = direction === "horizontal";

  // main axis: clues march along it; cross axis: they alternate between two rows/columns
  const mainStart = (horizontal ? cork.x : cork.y) + padding + (horizontal ? card.width : card.height) / 2;
  const mainEnd =
    (horizontal ? cork.x + cork.width : cork.y + cork.height) -
    padding -
    (horizontal ? card.width : card.height) / 2;
  const crossNear = (horizontal ? cork.y : cork.x) + padding + (horizontal ? card.height : card.width) / 2;
  const crossFar =
    (horizontal ? cork.y + cork.height : cork.x + cork.width) -
    padding -
    (horizontal ? card.height : card.width) / 2;
  const step = count > 1 ? (mainEnd - mainStart) / (count - 1) : 0;
  const mainCentre = (mainStart + mainEnd) / 2;

  return Array.from({ length: count }, (_, i) => {
    const main = count > 1 ? mainStart + step * i : mainCentre;
    const cross = i % 2 === 0 ? crossNear : crossFar;
    const base: Slot = {
      x: horizontal ? main : cross,
      y: horizontal ? cross : main,
      rotate: rotations.length ? (rotations[i % rotations.length] ?? 0) : 0,
    };
    return { ...base, ...slotOverrides?.[i] };
  });
}

/** A thread that droops a little under gravity between two pins. */
export function threadPath(a: Point, b: Point): string {
  const length = Math.hypot(b.x - a.x, b.y - a.y);
  const sag = visualConfig.thread.sag * Math.min(1, length / 420);
  const mx = (a.x + b.x) / 2;
  const my = (a.y + b.y) / 2 + sag;
  const r = (n: number) => Math.round(n * 10) / 10;
  return `M${r(a.x)} ${r(a.y)}Q${r(mx)} ${r(my)} ${r(b.x)} ${r(b.y)}`;
}

export function buildGeometry(count: number, layout: BoardLayout): BoardGeometry {
  const slots = buildSlots(count, layout);
  const pins = slots.map((s) => ({ x: s.x + layout.pinOffset.x, y: s.y + layout.pinOffset.y }));

  const segments: ThreadSegment[] = [];
  for (let i = 1; i < count; i++) {
    const a = pins[i - 1];
    const b = pins[i];
    if (a && b) segments.push({ index: i, d: threadPath(a, b) });
  }

  const extras: ExtraLink[] = [];
  for (const [from, to] of layout.extraLinks) {
    const a = pins[from];
    const b = pins[to];
    if (a && b) extras.push({ key: `${from}-${to}`, from, to, d: threadPath(a, b) });
  }
  return { slots, pins, segments, extras };
}

export type Viewport = { width: number; height: number };

/** Zoom that makes the focused card fill the configured share of the screen. */
export function focusZoom(
  view: Viewport,
  card: BoardLayout["card"],
  fraction: { cardWidthFraction: number; cardHeightFraction: number },
): number {
  return Math.min(
    (view.width * fraction.cardWidthFraction) / card.width,
    (view.height * fraction.cardHeightFraction) / card.height,
  );
}

/** Zoom that fits the whole scene on screen. */
export function fitZoom(view: Viewport, world: BoardLayout["world"], margin: number): number {
  return Math.min(view.width / world.width, view.height / world.height) * margin;
}
