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
/** Share of the first thread that is already drawn (a loose end) when the section appears. */
const STUB = 0.22;
/** Scroll-time length of one clue "beat" (arrive, reveal, dwell), in timeline units. */
const BEAT = 1.25;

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

  // The first thread is drawn by two independent drivers: a short "loose end" during the entrance
  // (`stub`) and the rest during the scrubbed sequence (`main`). Both write through one function,
  // so whichever is further along wins and they can never fight over stroke-dashoffset.
  const seg0 = { stub: 0, main: 0 };
  const seg0Els = n > 1 ? seg(0) : [];
  const drawSeg0 = () => {
    const offset = String(PL * (1 - Math.max(seg0.stub * STUB, seg0.main)));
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
  if (n > 1)
    intro.to(
      seg0,
      { stub: 1, duration: 0.9, ease: "power2.out", onUpdate: drawSeg0 },
      0.6,
    );

  ScrollTrigger.create({
    trigger: stage,
    start: "top 72%",
    onEnter: () => intro.play(),
    onLeaveBack: () => intro.reverse(),
  });

  // ---- Phases B to D: one scrubbed, pinned master timeline -------------------------------------
  const arrivals: number[] = [0];
  const dip = lite ? 0.9 : 0.74; // how far the camera pulls back mid-travel (cinematic arc)
  const scrollScreens = (n * 0.95 + 3.2) * (lite ? 0.8 : 1);

  const tl = gsap.timeline({
    defaults: { ease: "none" },
    scrollTrigger: {
      trigger: stage,
      start: "top top",
      end: () => `+=${Math.round(window.innerHeight * scrollScreens)}`,
      pin: true,
      anticipatePin: 1,
      scrub: lite ? true : 0.6,
      invalidateOnRefresh: true, // re-evaluates the function-based zoom values on resize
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

  let t = 0.5; // short dwell on the first clue before the camera moves
  for (let i = 1; i < n; i++) {
    const to = placements[i];
    const t0 = t;

    // Camera travels to the next clue: centre moves, zoom dips then settles (arc, not a slide).
    tl.to(cam, { cx: to.cx, cy: to.cy, duration: 0.72, ease: "power2.inOut" }, t0);
    tl.to(
      cam,
      {
        z: () => Math.min(closeZ(i - 1), closeZ(i)) * dip,
        duration: 0.36,
        ease: "sine.out",
      },
      t0,
    );
    tl.to(cam, { z: () => closeZ(i), duration: 0.36, ease: "sine.inOut" }, t0 + 0.36);

    // Thread extends from the previous pin and reaches the new one as the camera arrives.
    if (i === 1) {
      tl.to(
        seg0,
        { main: 1, duration: 0.55, ease: "power1.inOut", onUpdate: drawSeg0 },
        t0 + 0.12,
      );
    } else {
      tl.to(
        seg(i - 1),
        { strokeDashoffset: 0, duration: 0.55, ease: "power1.inOut" },
        t0 + 0.12,
      );
    }

    // Focus: previous clue dims, new clue comes into focus and its text is revealed.
    tl.to(shades(i - 1), { opacity: 0.5, duration: 0.35 }, t0);
    tl.to(shades(i), { opacity: 0, duration: 0.4 }, t0 + 0.3);
    tl.to(
      pin(i),
      {
        keyframes: [
          { scale: 1.55, duration: 0.1, ease: "power2.out" },
          { scale: 1, duration: 0.3, ease: "back.out(3)" },
        ],
      },
      t0 + 0.62,
    );
    tl.to(ra(i), { autoAlpha: 1, y: 0, duration: 0.28, ease: "power2.out" }, t0 + 0.6);
    tl.to(rb(i), { autoAlpha: 1, y: 0, duration: 0.28, ease: "power2.out" }, t0 + 0.74);

    arrivals[i] = t0 + 0.66;
    t = t0 + BEAT;
  }

  // Phase C: the last thread has landed. Let it settle, then pause.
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
  settle(t);
  const tD = t + 0.95; // after a brief visual pause

  // Phase D: pull away from the final clue to reveal the complete board.
  tl.to(cam, { cx: center.x, cy: center.y, duration: 1.9, ease: "power3.inOut" }, tD);
  tl.to(cam, { z: () => fitZ(), duration: 1.9, ease: "power3.inOut" }, tD);
  tl.to(allShades, { opacity: 0, duration: 0.8 }, tD + 0.1);
  if (layout.closing)
    tl.to(
      seg("closing"),
      { strokeDashoffset: 0, duration: 1.1, ease: "power1.inOut" },
      tD + 0.5,
    );
  settle(tD + 1.7);
  tl.to({}, { duration: 0.9 }, tD + 1.9); // hold the final composition before scrolling on

  // Keep the camera size current across resizes / orientation changes.
  const onRefreshInit = () => {
    measure();
    apply();
  };
  ScrollTrigger.addEventListener("refreshInit", onRefreshInit);
  apply();

  return () => ScrollTrigger.removeEventListener("refreshInit", onRefreshInit);
}
