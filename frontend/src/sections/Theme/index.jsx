import { useEffect, useMemo, useRef, useState } from "react";
import { useReducedMotion } from "motion/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { DEFAULT_THEMES, TRACKS, normalizeThemes } from "./themeData";
import ThemeBook from "./ThemeBook";
import "./theme-stack.css";

gsap.registerPlugin(ScrollTrigger);

function Theme({ themes }) {
  const [track, setTrack] = useState(null);
  const [animTick, setAnimTick] = useState(0);
  const pickerRef = useRef(null);
  const reduce = useReducedMotion();

  const all = useMemo(() => normalizeThemes(themes ?? DEFAULT_THEMES), [themes]);
  const items = useMemo(() => (track ? all.filter((t) => t.track === track) : []), [all, track]);

  useEffect(() => {
    const id = requestAnimationFrame(() => {
      ScrollTrigger.refresh();
    });
    return () => cancelAnimationFrame(id);
  }, [track, items.length]);

  const choose = (key) => {
    if (track === key) {
      setTrack(null);
      return;
    }
    setTrack(key);
    setAnimTick((n) => n + 1);
    requestAnimationFrame(() =>
      pickerRef.current?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" })
    );
  };

  const slideDir = track === "SOFTWARE" ? "right" : "left";

  return (
    <section id="theme" aria-labelledby="ts-heading" className="ts-section">
      <div className="ts-inner">
        <header className="ts-header">
          <p className="ts-eyebrow">
            <span className="ts-line" />
            Case Archive · Chapter I
          </p>
          <h2 id="ts-heading" className="ts-heading">
            Hackathon Themes
          </h2>
          <p className="ts-desc">
            Explore the hackathon themes from the Moriarty archive. Choose a track, investigate
            challenges and build solutions that make an impact.
          </p>
        </header>

        <div className="ts-picker" ref={pickerRef} role="group" aria-label="Choose a theme track">
          {TRACKS.map((tr) => (
            <button
              key={tr.key}
              type="button"
              className="ts-choice"
              aria-pressed={track === tr.key}
              onClick={() => choose(tr.key)}
            >
              <span className="ts-choice-kicker">{tr.kicker}</span>
              <span className="ts-choice-label">{tr.label}</span>
            </button>
          ))}
        </div>

        {!track && <p className="ts-hint">Select a track to open its casebook.</p>}

        {track &&
          (items.length === 0 ? (
            <div className="ts-empty" role="status">
              <p className="ts-empty-title">No themes announced</p>
              <p className="ts-empty-copy">
                The case files for this track are still sealed. Check back soon.
              </p>
            </div>
          ) : (
            <ThemeBook
              key={`${track}-${animTick}`}
              track={track}
              items={items}
              slideDir={slideDir}
              reduceMotion={Boolean(reduce)}
            />
          ))}
      </div>
    </section>
  );
}

export { Theme as default };
