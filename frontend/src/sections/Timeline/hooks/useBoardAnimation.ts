import { useLayoutEffect, type RefObject } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import type { AnimationSettings } from "../config/animation";
import type { BoardLayout } from "../config/layout";
import { fitZoom, focusZoom, type BoardGeometry } from "../lib/geometry";

gsap.registerPlugin(ScrollTrigger);

type Params = {
  stageRef: RefObject<HTMLDivElement | null>;
  viewportRef: RefObject<HTMLDivElement | null>;
  worldRef: RefObject<HTMLDivElement | null>;
  count: number;
  layout: BoardLayout;
  geometry: BoardGeometry;
  settings: AnimationSettings;
};

/**
 * Drives the whole investigation with ONE scrubbed GSAP timeline, so camera, cards, pins and
 * thread can never drift out of sync:
 *
 *   camera  : a plain object { cx, cy, z } (the board point at screen centre + zoom) is tweened
 *             and applied as translate + scale on the board element (transform only).
 *   thread  : each segment is an SVG path with pathLength=1; strokeDashoffset 1 -> 0 draws it.
 *   clues   : opacity / scale of a few elements per card; nothing triggers React re-renders.
 *
 * Phases per clue: pan + zoom dip, thread draws, pin presses in, card lights up, text writes in,
 * rest. After the last clue: a pause, then the camera pulls back to fit the whole board while
 * the extra threads are drawn. The first clue's entrance is played in time (not scrubbed) when
 * the section scrolls into view, so the close-up is complete before the user starts scrolling.
 *
 * Everything is created inside gsap.context(), so cleanup (route change, resize to another mode,
 * React StrictMode remount) reverts tweens, ScrollTriggers, pin spacers and inline styles.
 */
export function useBoardAnimation({
  stageRef,
  viewportRef,
  worldRef,
  count,
  layout,
  geometry,
  settings,
}: Params) {
  useLayoutEffect(() => {
    const stage = stageRef.current;
    const viewport = viewportRef.current;
    const world = worldRef.current;
    if (!stage || !viewport || !world || count === 0) return;

    const ctx = gsap.context(() => {
      const { intro, step, pin, card: cardCfg, finale } = settings;

      // ---- measuring -----------------------------------------------------------------
      const view = { width: 1, height: 1 };
      const measure = () => {
        view.width = Math.max(1, viewport.clientWidth);
        view.height = Math.max(1, viewport.clientHeight);
        return view;
      };
      measure();
      const zFocus = () => focusZoom(measure(), layout.card, settings.focus);
      const zFit = () => fitZoom(measure(), layout.world, finale.fitMargin);

      // ---- element lookups (arrays, so a missing element is just a no-op) -------------
      const q = (selector: string) => gsap.utils.toArray<Element>(selector, stage);
      const cards = Array.from({ length: count }, (_, i) => ({
        slot: q(`[data-card="${i}"]`),
        reveals: q(`[data-card="${i}"] [data-reveal]`),
        shade: q(`[data-card="${i}"] .tl-card__shade`),
        glow: q(`[data-card="${i}"] .tl-card__glow`),
        pin: q(`[data-pin="${i}"]`),
      }));
      const segment = (i: number) => q(`[data-seg="${i}"]`);
      const extras = geometry.extras.map((e) => q(`[data-extra="${e.key}"]`));
      const at = (i: number) => geometry.slots[i] ?? geometry.slots[0] ?? { x: 0, y: 0, rotate: 0 };

      // ---- initial state (kept in JS so the content stays visible if JS never runs) ----
      gsap.set(world, { transformOrigin: "0 0" });
      for (const c of cards) {
        gsap.set(c.reveals, { opacity: 0, y: 8 });
        gsap.set(c.shade, { opacity: cardCfg.shadeUnvisited });
        gsap.set(c.glow, { opacity: 0 });
        gsap.set(c.pin, { opacity: 0 });
      }
      gsap.set([...geometry.segments.map((s) => segment(s.index)), ...extras].flat(), {
        strokeDashoffset: 1,
      });

      // ---- camera ---------------------------------------------------------------------
      const cam = { cx: 0, cy: 0, z: 1 };
      const setX = gsap.quickSetter(world, "x", "px");
      const setY = gsap.quickSetter(world, "y", "px");
      const setScale = gsap.quickSetter(world, "scale");
      // Keeps the visible area inside the board (when zoomed in far enough to allow it).
      const clampAxis = (centre: number, viewSize: number, worldSize: number) => {
        const half = viewSize / (2 * cam.z);
        return half * 2 >= worldSize ? worldSize / 2 : gsap.utils.clamp(half, worldSize - half, centre);
      };
      const applyCamera = () => {
        const cx = settings.clampToWorld ? clampAxis(cam.cx, view.width, layout.world.width) : cam.cx;
        const cy = settings.clampToWorld ? clampAxis(cam.cy, view.height, layout.world.height) : cam.cy;
        setX(view.width / 2 - cx * cam.z);
        setY(view.height / 2 - cy * cam.z);
        setScale(cam.z);
      };

      // ---- entrance of the first clue (time based) -------------------------------------
      let introDone = false;
      const introTl = gsap.timeline({ paused: true, defaults: { immediateRender: false } });
      const first = cards[0];
      if (first) {
        introTl
          .fromTo(
            first.pin,
            { opacity: 0, y: -pin.dropDistance, scale: pin.dropScale },
            { opacity: 1, y: 0, scale: 1, duration: intro.pinDuration, ease: pin.ease },
            0,
          )
          .fromTo(first.slot, { scale: 1 }, { scale: cardCfg.activeScale, duration: 0.6 }, 0)
          .fromTo(first.shade, { opacity: cardCfg.shadeUnvisited }, { opacity: 0, duration: 0.6 }, 0)
          .fromTo(first.glow, { opacity: 0 }, { opacity: 1, duration: 0.6 }, 0)
          .fromTo(
            first.reveals,
            { opacity: 0, y: 8 },
            {
              opacity: 1,
              y: 0,
              duration: intro.revealDuration,
              stagger: intro.revealStagger,
              ease: "power1.out",
            },
            intro.pinDuration * 0.6,
          );
        if (count > 1) {
          introTl.fromTo(
            segment(1),
            { strokeDashoffset: 1 },
            { strokeDashoffset: 1 - intro.threadFraction, duration: intro.threadDuration, ease: "power1.out" },
            ">-0.3",
          );
        }
      }
      const playIntro = () => {
        introDone = true;
        introTl.play();
      };
      ScrollTrigger.create({
        trigger: stage,
        start: intro.triggerStart,
        onEnter: playIntro,
        onLeaveBack: () => {
          introDone = false;
          introTl.reverse();
        },
      });

      // ---- the scrubbed investigation ----------------------------------------------------
      const tl = gsap.timeline({
        defaults: { immediateRender: false },
        onUpdate: applyCamera,
        scrollTrigger: {
          trigger: stage,
          start: `top top+=${settings.pinTopOffset}`,
          end: () => `+=${window.innerHeight * settings.scrollScreens}`,
          pin: true,
          pinSpacing: true,
          anticipatePin: 1,
          scrub: settings.scrub,
          invalidateOnRefresh: true, // re-measure zoom levels when the window is resized
          onRefresh: applyCamera,
          onUpdate: (self) => {
            // Page loaded or jumped past the entrance: make sure the first clue is complete.
            if (self.progress > 0 && !introDone) {
              introDone = true;
              introTl.progress(1);
            }
          },
        },
      });

      // A. close-up of the first clue (rest while the entrance plays)
      const start = at(0);
      tl.fromTo(
        cam,
        { cx: start.x, cy: start.y, z: zFocus },
        { cx: start.x, cy: start.y, z: zFocus, duration: intro.hold, ease: "none", immediateRender: true },
        0,
      );

      // B. follow the zigzag, one clue at a time
      let t = intro.hold;
      for (let i = 1; i < count; i++) {
        const a = at(i - 1);
        const b = at(i);
        const T = t;
        const prev = cards[i - 1];
        const next = cards[i];
        if (!prev || !next) continue;
        const dip = () => zFocus() * step.travelZoomFactor;

        // camera: pan to the next clue, pulling out a little on the way so the thread reads
        tl.fromTo(
          cam,
          { cx: a.x, cy: a.y },
          { cx: b.x, cy: b.y, duration: step.travel, ease: step.travelEase },
          T,
        );
        tl.fromTo(cam, { z: zFocus }, { z: dip, duration: step.travel / 2, ease: "sine.out" }, T);
        tl.fromTo(
          cam,
          { z: dip },
          { z: zFocus, duration: step.travel / 2, ease: "sine.in" },
          T + step.travel / 2,
        );

        // thread: drawn from the previous pin to this one (the first one already hangs a little)
        tl.fromTo(
          segment(i),
          { strokeDashoffset: i === 1 ? 1 - intro.threadFraction : 1 },
          {
            strokeDashoffset: 0,
            duration: step.travel * (step.threadEnd - step.threadStart),
            ease: step.threadEase,
          },
          T + step.travel * step.threadStart,
        );

        // pin: pressed in the moment the thread reaches it
        tl.fromTo(
          next.pin,
          { opacity: 0, y: -pin.dropDistance, scale: pin.dropScale },
          { opacity: 1, y: 0, scale: 1, duration: step.pinDuration, ease: pin.ease },
          T + step.travel * step.threadEnd,
        );

        // previous clue relaxes
        tl.fromTo(
          prev.slot,
          { scale: cardCfg.activeScale },
          { scale: 1, duration: step.settleDuration, ease: "power2.out" },
          T,
        );
        tl.fromTo(prev.shade, { opacity: 0 }, { opacity: cardCfg.shadeVisited, duration: step.settleDuration }, T);
        tl.fromTo(prev.glow, { opacity: 1 }, { opacity: 0, duration: step.settleDuration }, T);

        // this clue lights up and its text is written in
        const light = T + step.travel * step.activateAt;
        tl.fromTo(
          next.slot,
          { scale: 1 },
          { scale: cardCfg.activeScale, duration: step.revealDuration, ease: "power2.out" },
          light,
        );
        tl.fromTo(next.shade, { opacity: cardCfg.shadeUnvisited }, { opacity: 0, duration: step.revealDuration }, light);
        tl.fromTo(next.glow, { opacity: 0 }, { opacity: 1, duration: step.revealDuration }, light);
        tl.fromTo(
          next.reveals,
          { opacity: 0, y: 8 },
          {
            opacity: 1,
            y: 0,
            duration: step.revealDuration,
            stagger: step.revealStagger,
            ease: "power1.out",
          },
          T + step.travel * step.revealAt,
        );

        t = T + step.travel + step.dwell;
      }

      // C + D. brief pause on the finished chain, then pull back to the whole board
      const lastIndex = count - 1;
      const last = at(lastIndex);
      const zoomStart = t + finale.pause;
      const lightsOut = finale.zoomOut * 0.6;

      tl.fromTo(
        cam,
        { cx: last.x, cy: last.y, z: zFocus },
        {
          cx: layout.world.width / 2,
          cy: layout.world.height / 2,
          z: zFit,
          duration: finale.zoomOut,
          ease: finale.zoomOutEase,
        },
        zoomStart,
      );
      cards.forEach((c, i) => {
        const isLast = i === lastIndex;
        tl.fromTo(
          c.shade,
          { opacity: isLast ? 0 : cardCfg.shadeVisited },
          { opacity: 0, duration: lightsOut },
          zoomStart,
        );
        if (isLast) {
          tl.fromTo(c.slot, { scale: cardCfg.activeScale }, { scale: 1, duration: lightsOut }, zoomStart);
          tl.fromTo(c.glow, { opacity: 1 }, { opacity: 0, duration: lightsOut }, zoomStart);
        }
      });
      extras.forEach((els, k) => {
        tl.fromTo(
          els,
          { strokeDashoffset: 1 },
          { strokeDashoffset: 0, duration: finale.extraLinksDuration, ease: "power1.inOut" },
          zoomStart + finale.zoomOut * 0.35 + k * finale.extraLinksStagger,
        );
      });
      tl.to({}, { duration: finale.endHold }, ">");

      applyCamera();
    }, stage);

    return () => ctx.revert();
  }, [stageRef, viewportRef, worldRef, count, layout, geometry, settings]);
}
