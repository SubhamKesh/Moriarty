import { useLayoutEffect, type RefObject } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { CAMERA, FOCUS, SCROLL, THREAD, TIMING } from "./config";
import {
  boardCenter,
  closeZoom,
  fitZoom,
  focusCenter,
  type BoardLayout,
  type Placement,
} from "./layout";

gsap.registerPlugin(ScrollTrigger);

const PL = THREAD.pathLength;
const GL = THREAD.glowLength;

type Options = { enabled: boolean; lite: boolean };

/**
 * Timing plan for `n` clues, in timeline units. Shared by the timeline builder and the snap points.
 * Clue 0 needs no journey; clue i (i >= 1) is reached by a journey starting at stepStart[i].
 */
export function planTimeline(n: number) {
  const beat = TIMING.travel + TIMING.dwell;
  const stepStart: number[] = new Array<number>(n).fill(0);
  for (let i = 1; i < n; i++) stepStart[i] = TIMING.firstDwell + (i - 1) * beat;

  const arrive = (i: number) => (i === 0 ? 0 : (stepStart[i] as number) + TIMING.travel);
  const lastArrive = n > 1 ? arrive(n - 1) : TIMING.firstDwell;
  const zoomStart = lastArrive + TIMING.lastDwell;
  const zoomEnd = zoomStart + TIMING.zoomOut;
  const total = zoomEnd + TIMING.finalHold;

  // Rest points for the scroll snap: the middle of each "clue is in focus" window, then the end.
  const rests: number[] = [0];
  for (let i = 1; i < n; i++) {
    const windowEnd = i + 1 < n ? (stepStart[i + 1] as number) : zoomStart;
    rests.push((arrive(i) + windowEnd) / 2);
  }
  rests.push(total);

  return { stepStart, arrive, zoomStart, zoomEnd, total, rests };
}

/**
 * Owns ALL motion for the board: one pinned, scrubbed GSAP timeline driving a virtual camera.
 *
 * Camera model: a plain object `cam = { cx, cy, z }` (board point to look at + zoom) is tweened by
 * the timeline. `apply()` turns it into ONE transform on `.tc-board`:
 *
 *     translate3d(viewW / 2 - z * cx, viewH / 2 - z * cy, 0) scale(z)
 *
 * so (cx, cy) always sits in the middle of the viewport. Tweening the centre and the zoom (rather
 * than raw x / y / scale) keeps the focus on a straight line between clues even while zooming.
 * No React state changes per frame, and nothing is measured per frame: the viewport size is read
 * only when ScrollTrigger refreshes (load, resize, orientation change).
 */
export function useBoardCamera(
  rootRef: RefObject<HTMLElement | null>,
  layout: BoardLayout,
  { enabled, lite }: Options,
) {
  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!enabled || !root) return;
    // gsap.context collects every tween and ScrollTrigger created inside; revert() undoes them all.
    const cleanups: Array<() => void> = [];
    const ctx = gsap.context(() => {
      const undo = build(root, layout, lite);
      if (undo) cleanups.push(undo);
    }, root);
    return () => {
      cleanups.forEach((fn) => fn());
      ctx.revert();
    };
  }, [rootRef, layout, enabled, lite]);
}

function build(root: HTMLElement, layout: BoardLayout, lite: boolean): (() => void) | undefined {
  const q = gsap.utils.selector(root);
  const stage = q(".tc-stage")[0] as HTMLElement | undefined;
  const camera = q(".tc-camera")[0] as HTMLElement | undefined;
  const board = q(".tc-board")[0] as HTMLElement | undefined;
  if (!stage || !camera || !board) return undefined;

  const counter = q("[data-tc-counter]")[0] as HTMLElement | undefined;
  const hint = q(".tc-hint");

  const { placements, threads, web, mode } = layout;
  const n = placements.length;
  if (n === 0) return undefined;
  const at = (i: number) => placements[i] as Placement;
  const centre = boardCenter(layout);

  // Element lookups, all scoped to this section.
  const card = (i: number) => q(`[data-card="${i}"]`);
  const partA = (i: number) => q(`[data-card="${i}"] .tc-a`);
  const partB = (i: number) => q(`[data-card="${i}"] .tc-b`);
  const pin = (i: number) => q(`[data-pin="${i}"]`);
  const laid = (id: string) => q(`[data-thread="${id}"] .tc-thread`);
  const glow = (id: string) => q(`[data-thread="${id}"] .tc-glow`);
  const junction = (id: string) => q(`[data-thread="${id}"] .tc-junction`);
  const all = placements.map((p) => p.index);

  // ---- Camera ---------------------------------------------------------------------------------
  let vw = 0;
  let camH = 0;
  const measure = () => {
    vw = camera.clientWidth;
    camH = camera.clientHeight;
  };
  measure();

  const closeZ = (i: number) => closeZoom(at(i), vw, camH, mode);
  const fitZ = () => fitZoom(layout, vw, camH);
  const focusX = (i: number) => focusCenter(at(i), closeZ(i), vw, mode).x;
  const focusY = (i: number) => focusCenter(at(i), closeZ(i), vw, mode).y;

  const cam = { cx: focusX(0), cy: focusY(0), z: closeZ(0) };
  const apply = () => {
    const tx = vw / 2 - cam.cx * cam.z;
    const ty = camH / 2 - cam.cy * cam.z;
    board.style.transform = `translate3d(${tx.toFixed(2)}px, ${ty.toFixed(2)}px, 0) scale(${cam.z.toFixed(4)})`;
  };
  apply();

  // ---- Initial visual state (set before the first paint) -----------------------------------------
  gsap.set(all.slice(1).flatMap(card), { opacity: FOCUS.upcomingOpacity });
  gsap.set(all.flatMap((i) => [...partA(i), ...partB(i)]), { opacity: 0, y: 12 });
  gsap.set(all.flatMap(pin), { scale: 0, opacity: 0, transformOrigin: "50% 50%" });
  gsap.set(
    [...threads, ...web].flatMap((t) => junction(t.id)),
    { opacity: 0 },
  );

  // ---- Intro: the first dossier is revealed as the section arrives (not scrubbed) ------------------
  // It drives only card 0's text and pin, which the scrubbed timeline never touches.
  const intro = gsap.timeline({ paused: true });
  intro
    .to(pin(0), { opacity: 1, scale: 1.5, duration: 0.15, ease: "power2.out" }, 0.1)
    .to(pin(0), { scale: 1, duration: 0.35, ease: "back.out(3)" }, 0.25)
    .to(partA(0), { opacity: 1, y: 0, duration: 0.6, ease: "power2.out" }, 0.25)
    .to(partB(0), { opacity: 1, y: 0, duration: 0.6, ease: "power2.out" }, 0.5);

  ScrollTrigger.create({
    trigger: stage,
    start: "top 75%",
    onEnter: () => void intro.play(),
    onLeaveBack: () => void intro.reverse(),
  });

  // ---- The scrubbed, pinned master timeline ---------------------------------------------------------
  const plan = planTimeline(n);
  const scrollScreens = plan.total * SCROLL.screensPerUnit * (lite ? SCROLL.liteFactor : 1);
  const restProgress = plan.rests.map((t) => t / plan.total);
  const arrivals = all.map((i) => plan.arrive(i));

  const tl = gsap.timeline({
    defaults: { ease: "none" },
    scrollTrigger: {
      trigger: stage,
      start: "top top",
      end: () => `+=${Math.round(window.innerHeight * scrollScreens)}`,
      pin: true,
      anticipatePin: SCROLL.anticipatePin,
      scrub: lite ? SCROLL.liteScrub : SCROLL.scrub,
      invalidateOnRefresh: true, // re-evaluates the function-based camera values after a resize
      // Gentle snap to the nearest clue once scrolling stops. Native scrolling is never intercepted.
      snap: { snapTo: restProgress, ...SCROLL.snap },
      // The board only gets its own compositor layer while the section is actually on screen.
      onToggle: (self) => {
        board.style.willChange = self.isActive ? "transform" : "auto";
      },
    },
    onUpdate: () => {
      apply();
      if (counter) {
        const time = tl.time();
        let idx = 0;
        for (let k = 0; k < arrivals.length; k++) if (time >= (arrivals[k] as number) - 0.2) idx = k;
        const text = String(idx + 1).padStart(2, "0");
        if (counter.textContent !== text) counter.textContent = text;
      }
    },
  });

  // Start framed on clue 1.
  tl.set(cam, { cx: () => focusX(0), cy: () => focusY(0), z: () => closeZ(0) }, 0);
  if (hint.length) tl.to(hint, { opacity: 0, duration: 0.3 }, 0.1);

  const dip = lite ? 0.92 : CAMERA.travelDip;

  for (let i = 1; i < n; i++) {
    const t0 = plan.stepStart[i] as number;
    const route = threads[i - 1];
    const T = TIMING.travel;

    // Camera journey: centre glides (eased), zoom dips a little mid-way then settles on the clue.
    tl.fromTo(
      cam,
      { cx: () => focusX(i - 1), cy: () => focusY(i - 1) },
      { cx: () => focusX(i), cy: () => focusY(i), duration: T, ease: "power2.inOut" },
      t0,
    );
    tl.fromTo(
      cam,
      { z: () => closeZ(i - 1) },
      { z: () => Math.min(closeZ(i - 1), closeZ(i)) * dip, duration: T / 2, ease: "sine.out" },
      t0,
    );
    tl.fromTo(
      cam,
      { z: () => Math.min(closeZ(i - 1), closeZ(i)) * dip },
      { z: () => closeZ(i), duration: T / 2, ease: "sine.inOut" },
      t0 + T / 2,
    );

    // The string is laid from the previous pin to the new one, with an amber comet running along it.
    if (route) {
      tl.fromTo(
        laid(route.id),
        { strokeDashoffset: PL },
        { strokeDashoffset: 0, duration: TIMING.threadDraw, ease: "power1.inOut" },
        t0 + 0.05,
      );
      tl.fromTo(
        glow(route.id),
        { strokeDashoffset: GL },
        { strokeDashoffset: -PL, duration: TIMING.glowTravel, ease: "power1.inOut" },
        t0 + 0.12,
      );
      if (route.junction)
        tl.fromTo(
          junction(route.id),
          { opacity: 0 },
          { opacity: 1, duration: 0.2 },
          t0 + 0.05 + TIMING.threadDraw / 2,
        );
    }

    // Focus: the clue we leave dims, the clue we reach brightens, its pin lands, its text appears.
    tl.fromTo(card(i - 1), { opacity: 1 }, { opacity: FOCUS.visitedOpacity, duration: 0.3 }, t0);
    tl.fromTo(
      card(i),
      { opacity: FOCUS.upcomingOpacity },
      { opacity: 1, duration: 0.35 },
      t0 + 0.28,
    );
    const landed = t0 + T * 0.6;
    tl.fromTo(pin(i), { scale: 0, opacity: 0 }, { scale: 1.5, opacity: 1, duration: 0.1 }, landed);
    tl.fromTo(pin(i), { scale: 1.5 }, { scale: 1, duration: 0.25, ease: "back.out(3)" }, landed + 0.1);
    tl.fromTo(
      partA(i),
      { opacity: 0, y: 12 },
      { opacity: 1, y: 0, duration: 0.3, ease: "power2.out" },
      t0 + T * 0.55,
    );
    tl.fromTo(
      partB(i),
      { opacity: 0, y: 12 },
      { opacity: 1, y: 0, duration: 0.3, ease: "power2.out" },
      t0 + T * 0.7,
    );
  }

  // ---- Final zoom-out: the whole board, the web of strings, everything in focus ---------------------
  const zs = plan.zoomStart;
  const last = n - 1;
  tl.fromTo(
    cam,
    { cx: () => focusX(last), cy: () => focusY(last) },
    { cx: centre.x, cy: centre.y, duration: TIMING.zoomOut, ease: "power3.inOut" },
    zs,
  );
  tl.fromTo(
    cam,
    { z: () => closeZ(last) },
    { z: () => fitZ(), duration: TIMING.zoomOut, ease: "power2.inOut" },
    zs,
  );

  // Every card comes fully into focus.
  const visited = all.slice(0, last).flatMap(card);
  if (visited.length)
    tl.fromTo(
      visited,
      { opacity: FOCUS.visitedOpacity },
      { opacity: 1, duration: 0.7, stagger: 0.05, ease: "power1.out" },
      zs + 0.2,
    );

  // The remaining strings are laid one after another; the amber comets run along them.
  web.forEach((t, k) => {
    const start = zs + 0.35 + k * TIMING.webStagger;
    tl.fromTo(
      laid(t.id),
      { strokeDashoffset: PL },
      { strokeDashoffset: 0, duration: TIMING.threadDraw + 0.1, ease: "power1.inOut" },
      start,
    );
    tl.fromTo(
      glow(t.id),
      { strokeDashoffset: GL },
      { strokeDashoffset: -PL, duration: TIMING.glowTravel + 0.15, ease: "power1.inOut" },
      start + 0.1,
    );
    if (t.junction)
      tl.fromTo(junction(t.id), { opacity: 0 }, { opacity: 1, duration: 0.2 }, start + 0.3);
  });

  // Phones: descriptions fade out in the overview so the titles and dates stay legible.
  if (mode === "portrait" && FOCUS.hideDescriptionInPortraitOverview) {
    tl.fromTo(
      all.flatMap(partB),
      { opacity: 1 },
      { opacity: 0, duration: 0.5, ease: "power1.inOut" },
      zs + TIMING.zoomOut * 0.45,
    );
  }

  // Pad to the planned length so the final hold keeps its scroll distance.
  tl.set({}, {}, plan.total);

  // ---- Resize / refresh handling ----------------------------------------------------------------------
  // Re-read the viewport only when ScrollTrigger refreshes, then repaint the camera with it.
  const onRefreshInit = () => measure();
  const onRefresh = () => apply();
  ScrollTrigger.addEventListener("refreshInit", onRefreshInit);
  ScrollTrigger.addEventListener("refresh", onRefresh);

  return () => {
    ScrollTrigger.removeEventListener("refreshInit", onRefreshInit);
    ScrollTrigger.removeEventListener("refresh", onRefresh);
    board.style.transform = "";
    board.style.willChange = "";
  };
}
