import { useLayoutEffect, type RefObject } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { boardCenter, closeZoom, fitZoom, type BoardLayout } from "./layout";

gsap.registerPlugin(ScrollTrigger);

type Options = { enabled: boolean; lite: boolean };

/**
 * Threads are normalised with pathLength={PL} (see Board.tsx). GSAP rounds stroke-dashoffset to whole
 * numbers, so a length of 1 would only ever be "hidden" or "drawn"; 1000 gives smooth progress.
 */
const PL = 1000;

// ---- Timing knobs ------------------------------------------------------------------------------
// Durations are in timeline units, not seconds: the scroll distance is derived from them
// (SCREENS_PER_UNIT), so changing a duration also changes how much the user has to scroll.

/** Rest on clue 1 before the camera first moves. */
const FIRST_DWELL = 0.35;
/** Camera travel between two clues. */
const TRAVEL = 0.72;
/** After a step starts, its text and pin are fully visible at this point. */
const REVEAL_DONE = 0.9;
/** One whole step: travel, reveal and a short rest. Smaller = less scrolling per clue. */
const BEAT = 1.15;
/** Rest on the LAST clue before the zoom-out starts. */
const LAST_PAUSE = 0.2;
/** Pull-back from the last clue to the whole board. */
const ZOOM_OUT = 1.9;
/** Rest on the finished board before the page scrolls on. */
const FINAL_HOLD = 0.4;
/** Screens of scrolling per timeline unit. Smaller = snappier (less scrolling per clue). */
const SCREENS_PER_UNIT = 0.6;

// ---- Snap knobs ------------------------------------------------------------------------------
// The board "steps" from clue to clue. The visitor scrolls freely until they have covered SNAP_AT of
// the way to the next clue; from then on the board finishes the move on its own clock and ignores
// further wheel / touch / key input until it has landed. Stopping short returns to the current clue.


// SNAP_AT: how far you must scroll before it commits.
// GLIDE.secondsPerUnit: raise it for slower, more cinematic moves.
// GLIDE.min and GLIDE.max: the shortest and longest a move can take.
// COOLDOWN_MS: how long input is ignored after a move.
// RETURN: the delay and speed of the ease-back.

/**
 * Share of the gap to the next (or previous) clue the visitor must scroll before the board takes
 * over. 0.3 = after 30% of the way it commits. Lower = easier to advance.
 */
const SNAP_AT = 0.4;
/**
 * The board's own move. Duration = distance left (in timeline units) x secondsPerUnit, clamped to
 * min..max seconds. Raise secondsPerUnit for a slower, more cinematic move.
 */
const GLIDE = { secondsPerUnit: 2, min: 0.6, max: 2, ease: "power2.out" };
/** Input is ignored while the board moves and for this long after (swallows wheel / key spam). */
const COOLDOWN_MS = 70;
/** When the visitor stops short of SNAP_AT: wait `delay` seconds, then ease back to the clue. */
const RETURN = { delay: 0.25, seconds: 0.5, ease: "power2.inOut" };

/** Pure timing plan for `n` clues, shared by the timeline builder and the snap points. */
export function planTimeline(n: number) {
  // stepStart[i]: when the camera starts travelling to clue i (clue 0 has no step).
  const stepStart: number[] = new Array<number>(n).fill(0);
  let cursor = FIRST_DWELL;
  for (let i = 1; i < n; i++) {
    stepStart[i] = cursor;
    cursor += BEAT;
  }
  const lastStart = stepStart[n - 1] ?? 0;
  const zoomStart = lastStart + REVEAL_DONE + LAST_PAUSE;
  const total = zoomStart + ZOOM_OUT + FINAL_HOLD;

  // Rest points: the middle of each "clue is fully visible" window. Scroll stops snap to these.
  const rests: number[] = [0];
  for (let i = 1; i < n; i++) {
    const windowEnd = i + 1 < n ? (stepStart[i + 1] ?? zoomStart) : zoomStart;
    rests.push(((stepStart[i] ?? 0) + REVEAL_DONE + windowEnd) / 2);
  }
  rests.push(zoomStart + ZOOM_OUT + 0.3); // whole board, thread settled
  return { stepStart, zoomStart, total, rests };
}

/**
 * Which way should the board commit? `pos` and `rests` are in the same unit (scroll pixels).
 * Returns +1 / -1 once `pos` is `at` of the way from rest `anchor` to the next / previous rest,
 * otherwise 0. There is no next rest after the last clue, so the visitor can scroll out of the
 * pinned section freely.
 */
export function stepToward(pos: number, anchor: number, rests: number[], at: number): -1 | 0 | 1 {
  const here = rests[anchor];
  const next = rests[anchor + 1];
  const prev = rests[anchor - 1];
  if (here === undefined) return 0;
  if (next !== undefined && pos >= here + (next - here) * at) return 1;
  if (prev !== undefined && pos <= here - (here - prev) * at) return -1;
  return 0;
}

/** Index of the rest closest to `pos` (used to find the current clue after a reload or resize). */
export function nearestRest(pos: number, rests: number[]): number {
  let best = 0;
  for (let k = 1; k < rests.length; k++) {
    if (Math.abs((rests[k] as number) - pos) < Math.abs((rests[best] as number) - pos)) best = k;
  }
  return best;
}

/**
 * Owns ALL motion for the investigation board: one scrubbed, pinned GSAP timeline.
 *
 * Camera model: a tiny proxy object `cam = { cx, cy, z }` (world point to look at + zoom) is tweened
 * by the timeline. After every update `apply()` converts it to one transform on `.inv-board`:
 *
 *     screen = (x + z * world.x, y + z * world.y)    with   x = viewW / 2 - z * cx
 *                                                           y = viewH / 2 - z * cy
 *
 * so the point (cx, cy) always sits in the middle of the camera. Tweening centre and zoom (not raw
 * x/y/scale) keeps the focus point on the straight line between clues, even while zooming.
 * No React state is touched per frame.
 */
export function useInvestigationTimeline(
  rootRef: RefObject<HTMLElement | null>,
  layout: BoardLayout,
  { enabled, lite }: Options,
) {
  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!enabled || !root) return;
    // gsap.context collects every tween / ScrollTrigger made inside, so one revert() cleans all.
    const ctx = gsap.context(() => build(root, layout, lite), root);
    return () => ctx.revert();
  }, [rootRef, layout, enabled, lite]);
}

function build(root: HTMLElement, layout: BoardLayout, lite: boolean) {
  const q = gsap.utils.selector(root);
  const stage = q(".inv-stage")[0] as HTMLElement | undefined;
  const camera = q(".inv-camera")[0] as HTMLElement | undefined;
  const board = q(".inv-board")[0] as HTMLElement | undefined;
  if (!stage || !camera || !board) return;

  const fore = lite ? null : ((q(".inv-fore")[0] as HTMLElement | undefined) ?? null);
  const counter = q("[data-inv-counter]")[0] as HTMLElement | undefined;
  const hint = q(".inv-hint")[0];
  const threadLayers = q(".inv-thread-layer");

  const { placements, mode } = layout;
  const n = placements.length;
  const center = boardCenter(layout);
  const all = placements.map((p) => p.index);

  // Element lookups (all scoped to this section).
  const shades = (i: number) => q(`[data-clue="${i}"] [data-shade]`);
  const ra = (i: number) => q(`[data-clue="${i}"] .inv-ra`);
  const rb = (i: number) => q(`[data-clue="${i}"] .inv-rb`);
  const pin = (i: number) => q(`[data-pin="${i}"]`);
  const seg = (key: number | "closing") => q(`[data-seg="${key}"] path`);
  const allShades = all.flatMap(shades);
  const introShades = q(`[data-clue="0"] [data-intro-shade]`);

  // The first thread has no loose end: it stays hidden until the camera starts moving.
  const seg0 = { main: 0 };
  const seg0Els = n > 1 ? seg(0) : [];
  const drawSeg0 = () => {
    const offset = String(PL * (1 - seg0.main));
    for (const el of seg0Els) (el as HTMLElement).style.strokeDashoffset = offset;
  };

  // ---- Camera ---------------------------------------------------------------------------
  let vw = 0;
  let camH = 0;
  const measure = () => {
    vw = camera.clientWidth;
    camH = camera.clientHeight;
  };
  measure();

  const closeZ = (i: number) => closeZoom(placements[i], vw, camH, mode);
  const fitZ = () => fitZoom(layout, vw, camH);

  const cam = { cx: placements[0].cx, cy: placements[0].cy, z: closeZ(0) };
  // One transform string per frame, written directly (transform-origin is 0 0 in the CSS).
  const apply = () => {
    const { cx, cy, z } = cam;
    board.style.transform = `translate3d(${vw / 2 - cx * z}px, ${camH / 2 - cy * z}px, 0) scale(${z})`;
    // Subtle parallax: desk props drift slightly against the board (world units, so it scales).
    if (fore)
      fore.style.transform = `translate3d(${(cx - center.x) * 0.05}px, ${(cy - center.y) * 0.05}px, 0)`;
  };

  // ---- Initial visual state (set before first paint) -----------------------------------------
  gsap.set(all.slice(1).flatMap(shades), { opacity: 0.55 });
  gsap.set(shades(0), { opacity: 0 });
  gsap.set(introShades, { opacity: 0.55 });
  gsap.set(
    all.flatMap((i) => [...ra(i), ...rb(i)]),
    { autoAlpha: 0, y: 10 },
  );
  gsap.set(
    [...all.slice(1, -1).flatMap(seg), ...(layout.closing ? seg("closing") : [])],
    { strokeDashoffset: PL },
  );
  drawSeg0();

  // ---- Phase A: intro (plays once the section is about to enter; not scrubbed) -----------------
  const intro = gsap.timeline({ paused: true });
  intro
    .to(introShades, { opacity: 0, duration: 0.9, ease: "power2.out" }, 0)
    .to(
      pin(0),
      {
        keyframes: [
          { scale: 1.55, duration: 0.12 },
          { scale: 1, duration: 0.35, ease: "back.out(3)" },
        ],
      },
      0.15,
    )
    .to(ra(0), { autoAlpha: 1, y: 0, duration: 0.6, ease: "power2.out" }, 0.3)
    .to(rb(0), { autoAlpha: 1, y: 0, duration: 0.6, ease: "power2.out" }, 0.55);

  ScrollTrigger.create({
    trigger: stage,
    start: "top 72%",
    onEnter: () => intro.play(),
    onLeaveBack: () => intro.reverse(),
  });

  // ---- Phases B to D: one scrubbed, pinned master timeline -------------------------------------
  const arrivals: number[] = [0];
  const dip = lite ? 0.9 : 0.74; // how far the camera pulls back mid-travel (cinematic arc)
  const plan = planTimeline(n);
  const scrollScreens = plan.total * SCREENS_PER_UNIT * (lite ? 0.8 : 1);

  const tl = gsap.timeline({
    defaults: { ease: "none" },
    scrollTrigger: {
      trigger: stage,
      start: "top top",
      end: () => `+=${Math.round(window.innerHeight * scrollScreens)}`,
      pin: true,
      anticipatePin: 1,
      scrub: lite ? true : 0.35,
      invalidateOnRefresh: true, // re-evaluates the function-based zoom values on resize
      // No built-in `snap`: attachStepper() below owns snapping so it can lock input while it moves.
    },
    onUpdate: () => {
      apply();
      if (counter) {
        const time = tl.time();
        let idx = 0;
        for (let k = 0; k < arrivals.length; k++) if (time >= arrivals[k]) idx = k;
        const text = String(idx + 1).padStart(2, "0");
        if (counter.textContent !== text) counter.textContent = text;
      }
    },
  });

  // Start framed on clue 1.
  tl.set(cam, { cx: placements[0].cx, cy: placements[0].cy, z: () => closeZ(0) }, 0);
  if (hint) tl.to(hint, { autoAlpha: 0, duration: 0.3 }, 0.1);

  for (let i = 1; i < n; i++) {
    const to = placements[i];
    const t0 = plan.stepStart[i] as number;

    // Camera travels to the next clue: centre moves, zoom dips then settles (arc, not a slide).
    tl.to(cam, { cx: to.cx, cy: to.cy, duration: TRAVEL, ease: "power2.inOut" }, t0);
    tl.to(
      cam,
      {
        z: () => Math.min(closeZ(i - 1), closeZ(i)) * dip,
        duration: TRAVEL / 2,
        ease: "sine.out",
      },
      t0,
    );
    tl.to(cam, { z: () => closeZ(i), duration: TRAVEL / 2, ease: "sine.inOut" }, t0 + TRAVEL / 2);

    // Thread extends from the previous pin and reaches the new one as the camera arrives.
    if (i === 1) {
      tl.to(
        seg0,
        { main: 1, duration: 0.45, ease: "power1.inOut", onUpdate: drawSeg0 },
        t0 + 0.1,
      );
    } else {
      tl.to(
        seg(i - 1),
        { strokeDashoffset: 0, duration: 0.45, ease: "power1.inOut" },
        t0 + 0.1,
      );
    }

    // Focus: previous clue dims, new clue comes into focus and its text fades in just as the
    // camera lands (done by REVEAL_DONE, which is where the snap rest points begin).
    tl.to(shades(i - 1), { opacity: 0.5, duration: 0.3 }, t0);
    tl.to(shades(i), { opacity: 0, duration: 0.35 }, t0 + 0.28);
    tl.to(
      pin(i),
      {
        keyframes: [
          { scale: 1.55, duration: 0.1, ease: "power2.out" },
          { scale: 1, duration: 0.3, ease: "back.out(3)" },
        ],
      },
      t0 + 0.5,
    );
    tl.to(ra(i), { autoAlpha: 1, y: 0, duration: 0.25, ease: "power2.out" }, t0 + 0.5);
    tl.to(rb(i), { autoAlpha: 1, y: 0, duration: 0.25, ease: "power2.out" }, t0 + 0.6);

    arrivals[i] = t0 + 0.6;
  }

  // Phase C: the last thread has landed. Let it settle, then a short pause (LAST_PAUSE).
  const settle = (at: number) => {
    if (!threadLayers.length) return;
    tl.to(
      threadLayers,
      {
        keyframes: [
          { y: 4, duration: 0.14, ease: "sine.out" },
          { y: -2, duration: 0.16, ease: "sine.inOut" },
          { y: 0, duration: 0.2, ease: "sine.inOut" },
        ],
      },
      at,
    );
  };
  settle(n > 1 ? (plan.stepStart[n - 1] as number) + 0.55 : 0);
  const tD = plan.zoomStart;

  // Phase D: pull away from the final clue to reveal the complete board.
  tl.to(cam, { cx: center.x, cy: center.y, duration: ZOOM_OUT, ease: "power3.inOut" }, tD);
  tl.to(cam, { z: () => fitZ(), duration: ZOOM_OUT, ease: "power3.inOut" }, tD);
  tl.to(allShades, { opacity: 0, duration: 0.8 }, tD + 0.1);
  if (layout.closing)
    tl.to(
      seg("closing"),
      { strokeDashoffset: 0, duration: 1.1, ease: "power1.inOut" },
      tD + 0.5,
    );
  settle(tD + 1.7);
  tl.to({}, { duration: FINAL_HOLD }, tD + ZOOM_OUT); // short hold on the final composition

  // Keep the camera size current across resizes / orientation changes.
  const onRefreshInit = () => {
    measure();
    apply();
  };
  ScrollTrigger.addEventListener("refreshInit", onRefreshInit);
  apply();

  const detachStepper = attachStepper(tl, plan.rests);

  return () => {
    ScrollTrigger.removeEventListener("refreshInit", onRefreshInit);
    detachStepper();
  };
}

/**
 * Clue-to-clue stepping on top of the scrubbed, pinned timeline (replaces ScrollTrigger's `snap`).
 *
 * - The visitor scrolls normally; the scrubbed timeline follows.
 * - Once they are SNAP_AT of the way to the next / previous clue, a tween of our own moves the
 *   scroll position to that clue's rest point. The scrub just follows, so the motion is smooth, and
 *   its pace no longer depends on how fast or how often the visitor scrolls.
 * - While that tween runs (plus COOLDOWN_MS) wheel, touch-move and key input is swallowed, so
 *   holding Page Down or spinning the wheel can't queue up or fight the move.
 * - Stopping short of SNAP_AT eases back to the current clue after RETURN.delay.
 * - Before the first and after the last clue nothing is intercepted, so the page scrolls on.
 *
 * `restUnits` are timeline times (see planTimeline); they are mapped onto the pin's scroll range here.
 */
function attachStepper(tl: gsap.core.Timeline, restUnits: number[]): () => void {
  const st = tl.scrollTrigger;
  if (!st) return () => {};

  const html = document.documentElement;
  const last = restUnits.length - 1;

  let anchor = -1; // index of the rest we are currently "on"; -1 = work it out from the scroll position
  let move: gsap.core.Tween | null = null; // our own scroll tween (commit or return)
  let locked = false; // true while a COMMIT move runs: input is swallowed
  let coolUntil = 0;
  let returnCall: gsap.core.Tween | null = null;
  let savedBehavior = "";

  const unitPx = () => (st.end - st.start) / (tl.duration() || 1);
  const restPx = () => restUnits.map((r) => st.start + r * unitPx());
  const inRange = (y: number) => y >= st.start - 1 && y <= st.end + 1;
  const blocked = () => locked || performance.now() < coolUntil;
  const syncAnchor = () => {
    if (anchor < 0) anchor = nearestRest(window.scrollY, restPx());
  };

  const stop = () => {
    if (!move) return;
    move.kill();
    move = null;
    locked = false;
    html.style.scrollBehavior = savedBehavior;
  };

  /** Move the scroll position to rest `target`. `commit` = full-pace move that locks input. */
  const glide = (target: number, commit: boolean) => {
    const to = restPx()[target];
    if (to === undefined) return;
    returnCall?.kill();
    stop();
    const from = window.scrollY;
    const dist = Math.abs(to - from);
    if (dist < 1) {
      anchor = target;
      return;
    }
    // A CSS `scroll-behavior: smooth` on <html> would make every scrollTo below animate on its own.
    savedBehavior = html.style.scrollBehavior;
    html.style.scrollBehavior = "auto";
    locked = commit;
    const proxy = { y: from };
    move = gsap.to(proxy, {
      y: to,
      duration: commit
        ? gsap.utils.clamp(GLIDE.min, GLIDE.max, (dist / unitPx()) * GLIDE.secondsPerUnit)
        : RETURN.seconds,
      ease: commit ? GLIDE.ease : RETURN.ease,
      onUpdate: () => window.scrollTo(window.scrollX, proxy.y),
      onComplete: () => {
        stop();
        anchor = target;
        if (commit) coolUntil = performance.now() + COOLDOWN_MS;
      },
    });
  };

  /** After the visitor stops scrolling short of SNAP_AT: ease back to the clue they were on. */
  const armReturn = () => {
    returnCall?.kill();
    returnCall = gsap.delayedCall(RETURN.delay, () => {
      const y = window.scrollY;
      if (move || !inRange(y)) return;
      syncAnchor();
      const home = restPx()[anchor];
      if (home === undefined) return;
      if (anchor === last && y >= home) return; // free scrolling after the finished board
      if (Math.abs(y - home) > 1) glide(anchor, false);
    });
  };

  const onScroll = () => {
    if (move) return; // that's our own tween moving the page
    const y = window.scrollY;
    if (y < st.start - 1) {
      anchor = 0;
      return;
    }
    if (y > st.end + 1) {
      anchor = last;
      return;
    }
    syncAnchor();
    if (!blocked()) {
      const dir = stepToward(y, anchor, restPx(), SNAP_AT);
      if (dir !== 0) {
        glide(anchor + dir, true);
        return;
      }
    }
    armReturn();
  };

  const onWheel = (e: WheelEvent) => {
    if (e.ctrlKey) return; // pinch-zoom
    if (blocked()) {
      if (e.cancelable) e.preventDefault();
    } else if (move) {
      stop(); // visitor grabbed the wheel during a return move: they take over
    }
  };
  const onTouchStart = () => {
    if (move && !locked) stop();
  };
  const onTouchMove = (e: TouchEvent) => {
    if (blocked() && e.cancelable) e.preventDefault();
  };

  const keyDir = (e: KeyboardEvent): -1 | 0 | 1 => {
    if (e.altKey || e.ctrlKey || e.metaKey) return 0;
    switch (e.key) {
      case "PageDown":
      case "ArrowDown":
        return 1;
      case "PageUp":
      case "ArrowUp":
        return -1;
      case " ":
        return e.shiftKey ? -1 : 1;
      default:
        return 0;
    }
  };
  const onKey = (e: KeyboardEvent) => {
    const dir = keyDir(e);
    if (dir === 0) return;
    if (e.target instanceof Element && e.target.closest("input, textarea, select, button, [contenteditable]"))
      return;
    if (!inRange(window.scrollY)) return;
    if (blocked()) {
      e.preventDefault(); // held key / repeated presses: swallow until the board has landed
      return;
    }
    syncAnchor();
    const target = anchor + dir;
    if (target < 0 || target > last) return; // first / last clue: let the page scroll on
    e.preventDefault();
    glide(target, true);
  };

  // Positions change on resize / font load: drop any move in flight and re-find the nearest clue.
  const onRefresh = () => {
    stop();
    anchor = -1;
    armReturn();
  };

  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("wheel", onWheel, { passive: false });
  window.addEventListener("touchstart", onTouchStart, { passive: true });
  window.addEventListener("touchmove", onTouchMove, { passive: false });
  window.addEventListener("keydown", onKey);
  ScrollTrigger.addEventListener("refresh", onRefresh);

  return () => {
    stop();
    returnCall?.kill();
    window.removeEventListener("scroll", onScroll);
    window.removeEventListener("wheel", onWheel);
    window.removeEventListener("touchstart", onTouchStart);
    window.removeEventListener("touchmove", onTouchMove);
    window.removeEventListener("keydown", onKey);
    ScrollTrigger.removeEventListener("refresh", onRefresh);
  };
}
