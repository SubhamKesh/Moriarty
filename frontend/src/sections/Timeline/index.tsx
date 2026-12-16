import { useMemo, useRef, type CSSProperties } from "react";
import { useReducedMotion } from "motion/react";
import "@fontsource/im-fell-english/400.css";
import "@fontsource/im-fell-english/400-italic.css";
import { timeline } from "@/data/timeline";
import Container from "@/components/ui/Container";
import { cssVars } from "./config";
import InvestigationBoard from "./InvestigationBoard";
import { computeLayout } from "./layout";
import TimelineCard from "./TimelineCard";
import { detectLite, useIsPortrait } from "./useBoardMode";
import { useBoardCamera } from "./useBoardCamera";
import "./timeline.css";

// Content: src/data/timeline.ts     Tunables: ./config.ts
// Layout maths: ./layout.ts         All motion: ./useBoardCamera.ts
// This file only wires them together.
export default function TimelineSection() {
  const reduceMotion = useReducedMotion();
  const portrait = useIsPortrait();
  const lite = useMemo(() => detectLite(), []);
  const layout = useMemo(
    () => computeLayout(timeline, portrait ? "portrait" : "landscape"),
    [portrait],
  );
  const rootRef = useRef<HTMLElement>(null);

  const animated = !reduceMotion;
  useBoardCamera(rootRef, layout, { enabled: animated, lite });

  const total = String(timeline.length).padStart(2, "0");
  const classes = ["tc-section", lite ? "tc-lite" : ""].join(" ").trim();

  return (
    <section id="timeline" ref={rootRef} className={classes} style={cssVars() as CSSProperties}>
      {animated ? (
        <div className="tc-stage">
          <h2 className="sr-only">Timeline</h2>
          <a href="#timeline-end" className="tc-skip">
            Skip timeline animation
          </a>
          <div className="tc-camera">
            <InvestigationBoard layout={layout} />
          </div>
          <div className="tc-hud" aria-hidden="true">
            <p className="tc-counter">
              Exhibit <b data-tc-counter>01</b> / {total}
            </p>
            <p className="tc-hint">Scroll to follow the thread</p>
          </div>
        </div>
      ) : (
        <StaticTimeline />
      )}
      <span id="timeline-end" />
    </section>
  );
}

/**
 * Reduced-motion version: no pinning, no scrubbing, no camera. The same cards, as a plain
 * readable grid in event order.
 */
function StaticTimeline() {
  return (
    <div className="tc-static">
      <Container>
        <h2 className="font-display text-3xl tc-static-heading">Timeline</h2>
        <ol className="tc-static-list">
          {timeline.map((item, i) => (
            <TimelineCard
              key={item.id}
              item={item}
              index={i}
              variant={i % 2 === 0 ? "clipping" : "dossier"}
            />
          ))}
        </ol>
      </Container>
    </div>
  );
}
