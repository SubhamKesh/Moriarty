import { useEffect, useMemo, useRef, type CSSProperties } from "react";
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

// Owner: Person 3.
// Text and every animation knob: config.ts. Look and layout: about.css. Images and chess pieces:
// ./assets. The typing is driven by typewriter.ts straight on the DOM (no React state per letter).
export default function About() {
  const reduce = Boolean(useReducedMotion());
  const lite = useMemo(() => detectLite(), []);
  const vars = useMemo(() => aboutCssVars(lite), [lite]);
  const floaters = lite ? FLOATERS.slice(0, ABOUT_CONFIG.lite.floaters) : FLOATERS;

  const sectionRef = useRef<HTMLElement>(null);
  const typedRef = useRef<HTMLSpanElement>(null);
  const restRef = useRef<HTMLSpanElement>(null);
  const caretRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const section = sectionRef.current;
    const typed = typedRef.current;
    const rest = restRef.current;
    if (!section || !typed || !rest || reduce) return; // reduced motion: static text, see JSX

    const tw = createTypewriter(
      { typed, rest, caret: caretRef.current },
      ABOUT_TEXT,
      ABOUT_CONFIG.typewriter,
      ABOUT_CONFIG.typewriter.keepCaret,
    );

    let started = false;
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          // "is-visible" gates the endless float / sway animations: off-screen = paused.
          section.classList.toggle("is-visible", e.isIntersecting);
          if (!started && e.intersectionRatio >= ABOUT_CONFIG.startAt) {
            started = true;
            section.classList.add("is-in"); // blood, Moriarty, chess pieces
            tw.start(); // typing
          }
        }
      },
      { threshold: [0, ABOUT_CONFIG.startAt] },
    );
    io.observe(section);

    return () => {
      io.disconnect();
      tw.destroy();
      section.classList.remove("is-in", "is-visible");
    };
  }, [reduce]);

  const classes = ["ab-section", "bg-board", reduce ? "is-reduced" : "", lite ? "is-lite" : ""]
    .join(" ")
    .trim();

  return (
    <section id="about" ref={sectionRef} className={classes} style={vars}>
      {/* Corner web, behind everything. */}
      <img className="ab-web" src={webUrl} alt="" aria-hidden="true" loading="lazy" decoding="async" />

      {/* Floating chess pieces, bottom-right zone. */}
      <div className="ab-zone" aria-hidden="true">
        {floaters.map((f, i) => (
          <span
            key={f.piece}
            className="ab-floater"
            style={
              {
                "--i": i,
                "--x": f.x,
                "--y": f.y,
                "--s": f.size,
                "--r": `${f.rotate}deg`,
                "--drift": `${f.drift}px`,
                "--tilt": `${f.tilt}deg`,
                "--dur": `${f.durationSec}s`,
                "--delay": `${f.delaySec}s`,
                "--op": f.opacity,
              } as CSSProperties
            }
          >
            <Piece name={f.piece} className="ab-piece" />
          </span>
        ))}
      </div>

      {/* Blood: sits under the paper, anchored to the figure's position. */}
      <div className="ab-anchor ab-anchor--bloom" aria-hidden="true">
        {!(lite && !ABOUT_CONFIG.lite.spray) && (
          <img className="ab-splat ab-splat--spray" src={splatSprayUrl} alt="" loading="lazy" decoding="async" />
        )}
        <img className="ab-splat ab-splat--core" src={splatCoreUrl} alt="" loading="lazy" decoding="async" />
      </div>

      <Container>
        <SectionHeading title="About" />
        <div className="ab-body">
          <div className="ab-sheet">
            {/* Screen readers get the whole paragraph at once, not letter by letter. */}
            <p className="sr-only">{ABOUT_TEXT}</p>
            <p className="ab-text" aria-hidden="true">
              <span ref={typedRef}>{reduce ? ABOUT_TEXT : null}</span>
              <span ref={caretRef} className="ab-caret" />
              <span ref={restRef} className="ab-rest" />
            </p>
          </div>
        </div>
      </Container>

      {/* Moriarty, in front of the paper. */}
      <div className="ab-anchor ab-anchor--figure" aria-hidden="true">
        <img
          className="ab-figure"
          src={moriartyUrl}
          alt=""
          width={277}
          height={756}
          loading="lazy"
          decoding="async"
        />
      </div>
    </section>
  );
}
