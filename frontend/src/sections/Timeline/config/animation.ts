// ANIMATION CONFIG for the detective timeline.
//
// All durations are RELATIVE units on one scrubbed GSAP timeline, not seconds: scroll distance
// (`scrollScreens`) is shared out between the phases in proportion to these numbers.
// Example: doubling `step.dwell` gives every clue twice as much "rest" scroll; raising
// `scrollScreens` makes the whole sequence take more scrolling.
import type { TimelineMode } from "../hooks/useTimelineMode";

export type AnimationSettings = {
  /** Height of the fixed navbar (px). The board pins just underneath it. */
  pinTopOffset: number;
  /** Total scroll distance of the pinned sequence, in viewport heights. */
  scrollScreens: number;
  /** Scroll smoothing in seconds (0.5 = camera trails the scroll slightly). `true` = locked. */
  scrub: number | boolean;

  /** Close-up framing: how much of the screen the focused card should fill (0 to 1). */
  focus: { cardWidthFraction: number; cardHeightFraction: number };
  /** Keep the camera inside the board so close-ups near an edge never show empty wall. */
  clampToWorld: boolean;

  /** Played in time (not scrubbed) when the section scrolls into view. */
  intro: {
    triggerStart: string; // ScrollTrigger start for the entrance
    pinDuration: number; // seconds: brass pin pressed into the first clue
    revealDuration: number; // seconds: title, date and description fade in
    revealStagger: number;
    threadFraction: number; // 0 to 1: how much of the first thread is already hanging
    threadDuration: number; // seconds
    /** Scroll "rest" on the first clue before the camera moves, in timeline units. */
    hold: number;
  };

  /** One camera move + thread draw between two clues. */
  step: {
    travel: number; // camera move duration
    travelEase: string;
    /** Dip the zoom while travelling so the thread is visible: 1 = none, 0.7 = 30% wider. */
    travelZoomFactor: number;
    threadStart: number; // 0 to 1 point of the travel when the thread starts to draw
    threadEnd: number; // 0 to 1 point of the travel when the thread has reached the next pin
    threadEase: string;
    pinDuration: number; // pin press-in length
    activateAt: number; // 0 to 1 point of the travel when the next card lights up
    revealAt: number; // 0 to 1 point of the travel when its text is written in
    revealDuration: number;
    revealStagger: number;
    settleDuration: number; // previous card relaxing back after being focused
    dwell: number; // rest on each clue
  };

  /** Pin press-in motion. */
  pin: { dropDistance: number; dropScale: number; ease: string };

  /** Card highlight. */
  card: {
    activeScale: number; // focused card grows slightly
    shadeUnvisited: number; // 0 to 1 darkness on clues the camera has not reached
    shadeVisited: number; // darkness on clues already investigated
  };

  /** After the last clue. */
  finale: {
    extraLinksDuration: number; // the web of extra threads being drawn
    extraLinksStagger: number;
    pause: number; // beat showing the finished sequence
    zoomOut: number; // pull-back duration
    zoomOutEase: string;
    fitMargin: number; // 1 = board touches screen edges, 0.9 = 10% breathing room
    endHold: number; // rest on the full board before the pin releases
  };
};

export const desktopAnimation: AnimationSettings = {
  pinTopOffset: 64,
  scrollScreens: 8,
  scrub: 0.6,
  focus: { cardWidthFraction: 0.5, cardHeightFraction: 0.7 },
  clampToWorld: false,
  intro: {
    triggerStart: "top 75%",
    pinDuration: 0.5,
    revealDuration: 0.7,
    revealStagger: 0.14,
    threadFraction: 0.16,
    threadDuration: 0.9,
    hold: 1.2,
  },
  step: {
    travel: 2.4,
    travelEase: "power2.inOut",
    travelZoomFactor: 0.62,
    threadStart: 0.08,
    threadEnd: 0.78,
    threadEase: "power1.inOut",
    pinDuration: 0.35,
    activateAt: 0.72,
    revealAt: 0.8,
    revealDuration: 0.5,
    revealStagger: 0.1,
    settleDuration: 0.5,
    dwell: 1.3,
  },
  pin: { dropDistance: 22, dropScale: 1.7, ease: "back.out(2.4)" },
  card: { activeScale: 1.04, shadeUnvisited: 0.5, shadeVisited: 0.18 },
  finale: {
    extraLinksDuration: 1.6,
    extraLinksStagger: 0.35,
    pause: 1,
    zoomOut: 3.2,
    zoomOutEase: "power2.inOut",
    fitMargin: 0.98,
    endHold: 1.4,
  },
};

/** Mobile: shorter scroll, simpler camera. Anything not listed here is inherited from desktop. */
export const mobileAnimation: AnimationSettings = {
  ...desktopAnimation,
  scrollScreens: 6,
  scrub: 0.3,
  focus: { cardWidthFraction: 0.92, cardHeightFraction: 0.5 },
  clampToWorld: true,
  intro: { ...desktopAnimation.intro, triggerStart: "top 85%" },
  step: { ...desktopAnimation.step, travel: 2, travelZoomFactor: 0.8, dwell: 1 },
  finale: { ...desktopAnimation.finale, zoomOut: 2.4, fitMargin: 1 },
};

export const getAnimation = (mode: TimelineMode): AnimationSettings =>
  mode === "mobile" ? mobileAnimation : desktopAnimation;
