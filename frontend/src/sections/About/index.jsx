import { useEffect, useMemo, useRef } from "react";
import { useReducedMotion } from "motion/react";
import Container from "@/components/ui/Container";
import SectionHeading from "@/components/ui/SectionHeading";
import moriartyUrl from "./assets/moriarty2.webp";
import splatCoreUrl from "./assets/splat-core.svg";
import splatSprayUrl from "./assets/splat-spray.svg";
import webUrl from "./assets/web.svg";
import { Piece } from "./assets/pieces";
import { ABOUT_CONFIG, ABOUT_TEXT, FLOATERS, aboutCssVars, detectLite } from "./config";
import { createTypewriter } from "./typewriter";
import "./about.css";

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
// Gentle ease-out that keeps growth visibly progressing across the full scroll travel
const easeBloom = (t) => 1 - Math.pow(1 - t, 1.35);

function About() {
  const reduce = Boolean(useReducedMotion());
  const lite = useMemo(() => detectLite(), []);
  const vars = useMemo(() => aboutCssVars(lite), [lite]);
  const floaters = lite ? FLOATERS.slice(0, ABOUT_CONFIG.lite.floaters) : FLOATERS;
  const sectionRef = useRef(null);
  const typedRef = useRef(null);
  const restRef = useRef(null);
  const caretRef = useRef(null);
  const bloomAnchorRef = useRef(null);
  const coreSplatRef = useRef(null);
  const spraySplatRef = useRef(null);

  // One-shot entrance for Moriarty, chess floaters, and typewriter
  useEffect(() => {
    const section = sectionRef.current;
    const typed = typedRef.current;
    const rest = restRef.current;
    if (!section || !typed || !rest || reduce) return;
    const tw = createTypewriter(
      { typed, rest, caret: caretRef.current },
      ABOUT_TEXT,
      ABOUT_CONFIG.typewriter,
      ABOUT_CONFIG.typewriter.keepCaret
    );
    let started = false;
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          section.classList.toggle("is-visible", e.isIntersecting);
          if (!started && e.intersectionRatio >= ABOUT_CONFIG.startAt) {
            started = true;
            section.classList.add("is-in");
            tw.start();
          }
        }
      },
      { threshold: [0, ABOUT_CONFIG.startAt] }
    );
    io.observe(section);
    return () => {
      io.disconnect();
      tw.destroy();
      section.classList.remove("is-in", "is-visible");
    };
  }, [reduce]);

  // Lightweight GPU-only scroll-scrubbed blood bloom behind Moriarty (extended smooth travel)
  useEffect(() => {
    const section = sectionRef.current;
    const core = coreSplatRef.current;
    const spray = spraySplatRef.current;
    if (!section || !core || reduce) return;

    const { startScale, startRotateDeg, opacity: targetOp, sprayStartScale } = ABOUT_CONFIG.bloom;
    let rafId = 0;

    const updateBloom = () => {
      rafId = 0;
      const vh = window.visualViewport?.height || window.innerHeight || 1;
      const isMobile = window.innerWidth < 768;
      const anchor = bloomAnchorRef.current;
      let raw;
      if (isMobile && anchor) {
        const aRect = anchor.getBoundingClientRect();
        const startY = vh * 1.06;
        const endY = vh * 0.28;
        raw = clamp01((startY - aRect.top) / Math.max(1, startY - endY));
      } else {
        const rect = section.getBoundingClientRect();
        const startY = vh * 0.98;
        const endY = -Math.min(rect.height * 0.38, vh * 0.48);
        raw = clamp01((startY - rect.top) / Math.max(1, startY - endY));
      }
      const pCore = easeBloom(raw);

      const coreScale = startScale + (1 - startScale) * pCore;
      const coreRot = startRotateDeg * (1 - pCore);
      const coreOp = targetOp * clamp01(raw * 1.85);
      core.style.transform = `scale3d(${coreScale.toFixed(4)}, ${coreScale.toFixed(4)}, 1) rotate(${coreRot.toFixed(2)}deg)`;
      core.style.opacity = coreOp.toFixed(3);

      if (spray) {
        const rawSpray = clamp01((raw - 0.16) / 0.84);
        const pSpray = easeBloom(rawSpray);
        const sprayScale = sprayStartScale + (1 - sprayStartScale) * pSpray;
        const sprayRot = startRotateDeg * (1 - pSpray);
        const sprayOp = targetOp * clamp01(rawSpray * 1.75);
        spray.style.transform = `scale3d(${sprayScale.toFixed(4)}, ${sprayScale.toFixed(4)}, 1) rotate(${sprayRot.toFixed(2)}deg)`;
        spray.style.opacity = sprayOp.toFixed(3);
      }
    };

    const schedule = () => {
      if (!rafId) rafId = window.requestAnimationFrame(updateBloom);
    };

    updateBloom();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule, { passive: true });
    window.visualViewport?.addEventListener("scroll", schedule, { passive: true });
    window.visualViewport?.addEventListener("resize", schedule, { passive: true });

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      window.visualViewport?.removeEventListener("scroll", schedule);
      window.visualViewport?.removeEventListener("resize", schedule);
    };
  }, [reduce, lite]);

  const classes = ["ab-section", "bg-board", reduce ? "is-reduced" : "", lite ? "is-lite" : ""].join(" ").trim();
  return <section id="about" ref={sectionRef} className={classes} style={vars}>
      {
    /* Corner web, behind everything. */
  }
      <img className="ab-web" src={webUrl} alt="" aria-hidden="true" loading="lazy" decoding="async" />

      {
    /* Floating chess pieces, bottom-right zone. */
  }
      <div className="ab-zone" aria-hidden="true">
        {floaters.map((f, i) => <span
    key={f.piece}
    className="ab-floater"
    style={{
      "--i": i,
      "--x": f.x,
      "--y": f.y,
      "--s": f.size,
      "--r": `${f.rotate}deg`,
      "--drift": `${f.drift}px`,
      "--tilt": `${f.tilt}deg`,
      "--dur": `${f.durationSec}s`,
      "--delay": `${f.delaySec}s`,
      "--op": f.opacity
    }}
  >
            <Piece name={f.piece} className="ab-piece" />
          </span>)}
      </div>

      {
    /* Blood: sits under the paper, anchored to the figure's position, scrubbed with scroll. */
  }
      <div ref={bloomAnchorRef} className="ab-anchor ab-anchor--bloom" aria-hidden="true">
        <img ref={spraySplatRef} className="ab-splat ab-splat--spray" src={splatSprayUrl} alt="" loading="eager" decoding="async" />
        <img ref={coreSplatRef} className="ab-splat ab-splat--core" src={splatCoreUrl} alt="" loading="eager" decoding="async" />
      </div>

      <Container>
        <SectionHeading title="About" />
        <div className="ab-body">
          <div className="ab-sheet">
            {
    /* Screen readers get the whole paragraph at once, not letter by letter. */
  }
            <p className="sr-only">{ABOUT_TEXT}</p>
            <p className="ab-text" aria-hidden="true">
              <span ref={typedRef}>{reduce ? ABOUT_TEXT : null}</span>
              <span ref={caretRef} className="ab-caret" />
              <span ref={restRef} className="ab-rest" />
            </p>
          </div>
        </div>
      </Container>

      {
    /* Moriarty, in front of the paper (rises once). */
  }
      <div className="ab-anchor ab-anchor--figure" aria-hidden="true">
        <img
    className="ab-figure"
    src={moriartyUrl}
    alt=""
    width={382}
    height={1214}
    loading="lazy"
    decoding="async"
  />
      </div>
    </section>;
}
export {
  About as default
};
