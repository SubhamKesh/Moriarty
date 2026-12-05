import { useMemo, useRef } from "react";
import { useReducedMotion } from "motion/react";
import "@fontsource/im-fell-english/400.css";
import "@fontsource/im-fell-english/400-italic.css";
import "@fontsource/caveat/500.css";
import { timeline } from "@/data/timeline";
import Container from "@/components/ui/Container";
import CaseFilePaper from "@/components/ui/CaseFilePaper";
import Board from "./Board";
import { computeLayout } from "./layout";
import { detectLite, useIsPortrait } from "./useBoardMode";
import { useInvestigationTimeline } from "./useInvestigationTimeline";
import { useStaticFit } from "./useStaticFit";
import "./timeline.css";

// Owner: Person 3.
// Content lives in data/timeline.ts, layout maths in layout.ts, all motion in
// useInvestigationTimeline.ts. This file only wires them together.
export default function Timeline() {
  const reduceMotion = useReducedMotion();
  const portrait = useIsPortrait();
  const lite = useMemo(() => detectLite(), []);
  const layout = useMemo(
    () => computeLayout(timeline, portrait ? "portrait" : "landscape"),
    [portrait],
  );
  const rootRef = useRef<HTMLElement>(null);

  const animated = !reduceMotion;
  useInvestigationTimeline(rootRef, layout, { enabled: animated, lite });

  const total = String(timeline.length).padStart(2, "0");
  const classes = ["inv-section", animated ? "" : "inv-static", lite ? "inv-lite" : ""]
    .join(" ")
    .trim();

  return (
    <section id="timeline" ref={rootRef} className={classes}>
      <h2 className="sr-only">Timeline</h2>

      {animated ? (
        <div className="inv-stage">
          <a href="#timeline-end" className="inv-skip">
            Skip timeline animation
          </a>
          <div className="inv-camera">
            {/* The board is decorative here; the same information is in the list below. */}
            <div aria-hidden="true">
              <Board layout={layout} />
            </div>
            <div className="inv-light" aria-hidden="true" />
          </div>
          <div className="inv-hud" aria-hidden="true">
            <p className="inv-counter">
              Exhibit <b data-inv-counter>01</b> / {total}
            </p>
            <p className="inv-hint">Scroll to follow the thread</p>
          </div>
        </div>
      ) : (
        <StaticBoard layout={layout} />
      )}

      <EvidenceList visible={!animated} />
      <span id="timeline-end" />
    </section>
  );
}

/** Reduced-motion version: the finished board, scaled to fit, with no scroll pinning. */
function StaticBoard({ layout }: { layout: ReturnType<typeof computeLayout> }) {
  const { wrapRef, hostRef } = useStaticFit(layout.width);
  return (
    <div className="bg-[#170e09] pt-20">
      <div
        ref={wrapRef}
        className="relative mx-auto w-full max-w-6xl overflow-hidden"
        style={{ aspectRatio: `${layout.width} / ${layout.height}` }}
      >
        <div
          ref={hostRef}
          style={{ transformOrigin: "0 0", width: layout.width, height: layout.height }}
          aria-hidden="true"
        >
          <Board layout={layout} />
        </div>
      </div>
    </div>
  );
}

/**
 * Every event as plain, ordered text. Screen-reader-only while the animation runs; shown as a
 * normal readable list in reduced-motion mode. Important information never lives only in motion.
 */
function EvidenceList({ visible }: { visible: boolean }) {
  return (
    <div className={visible ? "bg-board py-14" : "sr-only"}>
      <Container>
        <ol className="mx-auto max-w-2xl space-y-4">
          {timeline.map((item) => (
            <li key={item.id}>
              <CaseFilePaper>
                <p className="text-sm text-evidence">{item.date}</p>
                <h3 className="font-display text-xl">{item.title}</h3>
                <p className="mt-1">{item.description}</p>
              </CaseFilePaper>
            </li>
          ))}
        </ol>
      </Container>
    </div>
  );
}
