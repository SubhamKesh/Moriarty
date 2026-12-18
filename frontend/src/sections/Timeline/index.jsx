import { useEffect, useMemo, useRef } from "react";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useReducedMotion } from "motion/react";
import "@fontsource/im-fell-english/400.css";
import "@fontsource/im-fell-english/400-italic.css";
import { useBootstrap } from "@/context/BootstrapContext";
import Container from "@/components/ui/Container";
import { cssVars } from "./config";
import InvestigationBoard from "./InvestigationBoard";
import { computeLayout } from "./layout";
import TimelineCard from "./TimelineCard";
import { detectLite, useIsPortrait } from "./useBoardMode";
import { useBoardCamera } from "./useBoardCamera";
import "./timeline.css";

function TimelineSection() {
  const reduceMotion = useReducedMotion();
  const { timeline, siteSections, loading } = useBootstrap();
  const items = useMemo(
    () => [...(timeline || [])].sort((a, b) => (a.sortOrder ?? 999) - (b.sortOrder ?? 999)),
    [timeline]
  );
  const sectionLayoutKey = useMemo(
    () =>
      (siteSections || [])
        .map((s) => [s.key, s.order, s.visible !== false].join(":"))
        .join(","),
    [siteSections]
  );
  const portrait = useIsPortrait();
  const lite = useMemo(() => detectLite(), []);
  const layout = useMemo(
    () => computeLayout(items, portrait ? "portrait" : "landscape"),
    [items, portrait]
  );
  const rootRef = useRef(null);
  const animated = !reduceMotion;
  useBoardCamera(rootRef, layout, { enabled: animated, lite });

  useEffect(() => {
    if (!animated || items.length === 0) return;
    let raf2 = 0;
    const raf1 = window.requestAnimationFrame(() => {
      raf2 = window.requestAnimationFrame(() => {
        ScrollTrigger.refresh();
      });
    });
    return () => {
      window.cancelAnimationFrame(raf1);
      window.cancelAnimationFrame(raf2);
    };
  }, [animated, items.length, loading, sectionLayoutKey]);

  const total = String(items.length).padStart(2, "0");
  const classes = ["tc-section", lite ? "tc-lite" : ""].join(" ").trim();
  if (items.length === 0) return null;

  return (
    <section id="timeline" ref={rootRef} className={classes} style={cssVars()}>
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
        <StaticTimeline items={items} />
      )}
      <span id="timeline-end" />
    </section>
  );
}

function StaticTimeline({ items }) {
  return (
    <div className="tc-static">
      <Container>
        <h2 className="font-display text-3xl tc-static-heading">Timeline</h2>
        <ol className="tc-static-list">
          {items.map((item, i) => (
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

export { TimelineSection as default };