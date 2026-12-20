import { getHeaderOffset } from "@/lib/headerOffset";

let activeFadeTimer = 0;
let activeResetTimer = 0;

function getFadeTarget() {
  return document.querySelector("main") || document.body;
}

function prefersReducedMotion() {
  return (
    typeof window !== "undefined" &&
    window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
  );
}

/**
 * Direct instant jump to a Y position or CSS selector with a quick subtle fade,
 * so clicking navbar links never scrubs through intermediate GSAP ScrollTrigger
 * sections (such as Theme or the pinned Timeline).
 */
export function instantJump({ selector = null, top = null, hashUrl = null } = {}) {
  const resolveTop = () => {
    if (typeof top === "number") return Math.max(0, top);
    if (!selector) return 0;
    const el = document.querySelector(selector);
    if (!el) return null;
    return Math.max(0, el.getBoundingClientRect().top + window.scrollY - getHeaderOffset());
  };

  const initialTop = resolveTop();
  if (initialTop === null) return false;

  if (hashUrl) {
    window.history.replaceState(null, "", hashUrl);
  }

  window.clearTimeout(activeFadeTimer);
  window.clearTimeout(activeResetTimer);

  const target = getFadeTarget();
  const skipFade = prefersReducedMotion() || !target;

  const performJump = () => {
    const exactTop = resolveTop();
    if (exactTop !== null) {
      window.scrollTo({ top: exactTop, left: 0, behavior: "instant" });
    }
  };

  if (skipFade) {
    performJump();
    window.requestAnimationFrame(performJump);
    return true;
  }

  target.style.transition = "opacity 95ms ease-out";
  target.style.opacity = "0";

  activeFadeTimer = window.setTimeout(() => {
    performJump();
    window.requestAnimationFrame(() => {
      performJump();
      target.style.transition = "opacity 160ms ease-out";
      target.style.opacity = "1";
      activeResetTimer = window.setTimeout(() => {
        target.style.transition = "";
        target.style.opacity = "";
      }, 175);
    });
  }, 95);

  return true;
}
