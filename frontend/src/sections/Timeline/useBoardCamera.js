import { useLayoutEffect } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { CAMERA, FOCUS, SCROLL, THREAD, TIMING } from "./config";
import {
  boardCenter,
  closeZoom,
  fitZoom,
  focusCenter
} from "./layout";

gsap.registerPlugin(ScrollTrigger);

const PL = THREAD.pathLength;
const GL = THREAD.glowLength;

function planTimeline(n) {
  const beat = TIMING.travel + TIMING.dwell;
  const stepStart = new Array(n).fill(0);
  for (let i = 1; i < n; i++) stepStart[i] = TIMING.firstDwell + (i - 1) * beat;
  const arrive = (i) => (i === 0 ? 0 : stepStart[i] + TIMING.travel);
  const lastArrive = n > 1 ? arrive(n - 1) : TIMING.firstDwell;
  const zoomStart = lastArrive + TIMING.lastDwell;
  const zoomEnd = zoomStart + TIMING.zoomOut;
  const total = zoomEnd + TIMING.finalHold;
  const rests = [0];
  for (let i = 1; i < n; i++) {
    const windowEnd = i + 1 < n ? stepStart[i + 1] : zoomStart;
    rests.push((arrive(i) + windowEnd) / 2);
  }
  rests.push(total);
  return { stepStart, arrive, zoomStart, zoomEnd, total, rests };
}

function useBoardCamera(rootRef, layout, { enabled, lite }) {
  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!enabled || !root) return;
    const cleanups = [];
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

function build(root, layout, lite) {
  const q = gsap.utils.selector(root);
  const stage = q(".tc-stage")[0];
  const camera = q(".tc-camera")[0];
  const board = q(".tc-board")[0];
  if (!stage || !camera || !board) return void 0;
  const counter = q("[data-tc-counter]")[0];
  const hint = q(".tc-hint");
  const { placements, threads, web, mode } = layout;
  const n = placements.length;
  if (n === 0) return void 0;
  const at = (i) => placements[i];
  const centre = boardCenter(layout);
  const card = (i) => q(`[data-card="${i}"]`);
  const partA = (i) => q(`[data-card="${i}"] .tc-a`);
  const partB = (i) => q(`[data-card="${i}"] .tc-b`);
  const pin = (i) => q(`[data-pin="${i}"]`);
  const laid = (id) => q(`[data-thread="${id}"] .tc-thread`);
  const glow = (id) => q(`[data-thread="${id}"] .tc-glow`);
  const junction = (id) => q(`[data-thread="${id}"] .tc-junction`);
  const all = placements.map((p) => p.index);

  let vw = 0;
  let camH = 0;
  const measure = () => {
    vw = camera.clientWidth;
    camH = camera.clientHeight;
  };
  measure();

  const closeZ = (i) => closeZoom(at(i), vw, camH, mode);
  const fitZ = () => fitZoom(layout, vw, camH);
  const focusX = (i) => focusCenter(at(i), closeZ(i), vw, mode).x;
  const focusY = (i) => focusCenter(at(i), closeZ(i), vw, mode).y;

  // Promote the board layer once up front to avoid mid-scroll compositor hitches
  board.style.willChange = "transform";
  board.style.backfaceVisibility = "hidden";

  const cam = { cx: focusX(0), cy: focusY(0), z: closeZ(0) };
  const apply = () => {
    const tx = vw / 2 - cam.cx * cam.z;
    const ty = camH / 2 - cam.cy * cam.z;
    board.style.transform = `translate3d(${tx}px, ${ty}px, 0) scale(${cam.z})`;
  };
  apply();

  gsap.set(all.slice(1).flatMap(card), { opacity: FOCUS.upcomingOpacity });
  gsap.set(all.flatMap((i) => [...partA(i), ...partB(i)]), { opacity: 0, y: 12 });
  gsap.set(all.flatMap(pin), { scale: 0, opacity: 0, transformOrigin: "50% 50%" });
  gsap.set(
    [...threads, ...web].flatMap((t) => junction(t.id)),
    { opacity: 0 }
  );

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
    onEnterBack: () => void intro.play(),
    onLeaveBack: () => void intro.reverse()
  });

  const plan = planTimeline(n);
  const scrollScreens = plan.total * SCROLL.screensPerUnit * (lite ? SCROLL.liteFactor : 1);
  const arrivals = all.map((i) => plan.arrive(i));

  const tl = gsap.timeline({
    defaults: { ease: "none", immediateRender: false },
    scrollTrigger: {
      trigger: stage,
      start: "top top",
      end: () => `+=${Math.round(window.innerHeight * scrollScreens)}`,
      pin: true,
      anticipatePin: 1,
      scrub: lite ? 0.65 : 1.15,
      invalidateOnRefresh: true,
      onUpdate: (self) => {
        if (self.progress > 0 && intro.progress() < 1) {
          intro.progress(1);
        }
      }
    },
    onUpdate: () => {
      apply();
      if (counter) {
        const time = tl.time();
        let idx = 0;
        for (let k = 0; k < arrivals.length; k++) if (time >= arrivals[k] - 0.2) idx = k;
        const text = String(idx + 1).padStart(2, "0");
        if (counter.textContent !== text) counter.textContent = text;
      }
    }
  });

  tl.set(cam, { cx: () => focusX(0), cy: () => focusY(0), z: () => closeZ(0) }, 0);
  if (hint.length) tl.to(hint, { opacity: 0, duration: 0.3 }, 0.1);
  const dip = lite ? 0.92 : CAMERA.travelDip;

  for (let i = 1; i < n; i++) {
    const t0 = plan.stepStart[i];
    const route = threads[i - 1];
    const T = TIMING.travel;
    tl.fromTo(
      cam,
      { cx: () => focusX(i - 1), cy: () => focusY(i - 1) },
      { cx: () => focusX(i), cy: () => focusY(i), duration: T, ease: "power2.inOut" },
      t0
    );
    tl.fromTo(
      cam,
      { z: () => closeZ(i - 1) },
      { z: () => Math.min(closeZ(i - 1), closeZ(i)) * dip, duration: T / 2, ease: "sine.out" },
      t0
    );
    tl.fromTo(
      cam,
      { z: () => Math.min(closeZ(i - 1), closeZ(i)) * dip },
      { z: () => closeZ(i), duration: T / 2, ease: "sine.inOut" },
      t0 + T / 2
    );
    if (route) {
      tl.fromTo(
        laid(route.id),
        { strokeDashoffset: PL },
        { strokeDashoffset: 0, duration: TIMING.threadDraw, ease: "power1.inOut" },
        t0 + 0.05
      );
      tl.fromTo(
        glow(route.id),
        { strokeDashoffset: GL },
        { strokeDashoffset: -PL, duration: TIMING.glowTravel, ease: "power1.inOut" },
        t0 + 0.12
      );
      if (route.junction)
        tl.fromTo(
          junction(route.id),
          { opacity: 0 },
          { opacity: 1, duration: 0.2 },
          t0 + 0.05 + TIMING.threadDraw / 2
        );
    }
    tl.fromTo(card(i - 1), { opacity: 1 }, { opacity: FOCUS.visitedOpacity, duration: 0.3 }, t0);
    tl.fromTo(
      card(i),
      { opacity: FOCUS.upcomingOpacity },
      { opacity: 1, duration: 0.35 },
      t0 + 0.28
    );
    const landed = t0 + T * 0.6;
    tl.fromTo(pin(i), { scale: 0, opacity: 0 }, { scale: 1.5, opacity: 1, duration: 0.1 }, landed);
    tl.fromTo(pin(i), { scale: 1.5 }, { scale: 1, duration: 0.25, ease: "back.out(3)" }, landed + 0.1);
    tl.fromTo(
      partA(i),
      { opacity: 0, y: 12 },
      { opacity: 1, y: 0, duration: 0.3, ease: "power2.out" },
      t0 + T * 0.55
    );
    tl.fromTo(
      partB(i),
      { opacity: 0, y: 12 },
      { opacity: 1, y: 0, duration: 0.3, ease: "power2.out" },
      t0 + T * 0.7
    );
  }

  const zs = plan.zoomStart;
  const last = n - 1;
  tl.fromTo(
    cam,
    { cx: () => focusX(last), cy: () => focusY(last) },
    { cx: centre.x, cy: centre.y, duration: TIMING.zoomOut, ease: "power3.inOut" },
    zs
  );
  tl.fromTo(
    cam,
    { z: () => closeZ(last) },
    { z: () => fitZ(), duration: TIMING.zoomOut, ease: "power2.inOut" },
    zs
  );

  const visited = all.slice(0, last).flatMap(card);
  if (visited.length)
    tl.fromTo(
      visited,
      { opacity: FOCUS.visitedOpacity },
      { opacity: 1, duration: 0.7, stagger: 0.05, ease: "power1.out" },
      zs + 0.2
    );

  web.forEach((t, k) => {
    const start = zs + 0.35 + k * TIMING.webStagger;
    tl.fromTo(
      laid(t.id),
      { strokeDashoffset: PL },
      { strokeDashoffset: 0, duration: TIMING.threadDraw + 0.1, ease: "power1.inOut" },
      start
    );
    tl.fromTo(
      glow(t.id),
      { strokeDashoffset: GL },
      { strokeDashoffset: -PL, duration: TIMING.glowTravel + 0.15, ease: "power1.inOut" },
      start + 0.1
    );
    if (t.junction)
      tl.fromTo(junction(t.id), { opacity: 0 }, { opacity: 1, duration: 0.2 }, start + 0.3);
  });

  if (mode === "portrait" && FOCUS.hideDescriptionInPortraitOverview) {
    tl.fromTo(
      all.flatMap(partB),
      { opacity: 1 },
      { opacity: 0, duration: 0.5, ease: "power1.inOut" },
      zs + TIMING.zoomOut * 0.45
    );
  }

  tl.set({}, {}, plan.total);

  const onRefreshInit = () => measure();
  const onRefresh = () => {
    if (tl.progress() === 0) {
      cam.cx = focusX(0);
      cam.cy = focusY(0);
      cam.z = closeZ(0);
    }
    apply();
  };
  const onWindowLoad = () => ScrollTrigger.refresh();
  ScrollTrigger.addEventListener("refreshInit", onRefreshInit);
  ScrollTrigger.addEventListener("refresh", onRefresh);
  window.addEventListener("load", onWindowLoad, { once: true });

  return () => {
    ScrollTrigger.removeEventListener("refreshInit", onRefreshInit);
    ScrollTrigger.removeEventListener("refresh", onRefresh);
    window.removeEventListener("load", onWindowLoad);
    board.style.transform = "";
    board.style.willChange = "";
    board.style.backfaceVisibility = "";
  };
}

export { planTimeline, useBoardCamera };