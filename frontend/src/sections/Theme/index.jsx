import { useEffect, useId, useMemo, useRef, useState } from "react";
import { motion, useReducedMotion, useScroll, useTransform } from "motion/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SCENES } from "./ThemeScenes";
import { RichContent } from "@/lib/textFormat";
import { DEFAULT_THEMES, TRACKS, normalizeThemes } from "./themeData";
import "./theme-stack.css";

gsap.registerPlugin(ScrollTrigger);

/*
  Props:
    themes  Array of theme objects from the API (see themeData.js for the shape).
- undefined / null  -> built-in DEFAULT_THEMES (offline fallback)
- []                -> "No themes announced" in both tracks
*/

const face = (_t) => ({
  background: "radial-gradient(ellipse at 85% 0%, rgb(116 19 25 / 0.22), transparent 55%), #141011"
});

function Photo({ t, i }) {
  const [ok, setOk] = useState(Boolean(t.photo));
  const tilt = i % 2 === 0 ? "-3deg" : "3deg";
  /* scene is looked up in our own map only: unknown keys fall back to "generic", never raw HTML from the API */
  const scene = SCENES[t.scene] ?? SCENES.generic;
  return (
    <div className="ts-photo" aria-hidden style={{ "--tilt": tilt }}>
      <span className="ts-scene" dangerouslySetInnerHTML={{ __html: scene }} />
      <span className="ts-tone" />
      <span className="ts-rim" />
      <span className="ts-grain" />
      <span className="ts-vig" />
      {ok && (
        <div className="ts-polaroid">
          <img src={t.photo} alt="" loading="lazy" onError={() => setOk(false)} />
          <span className="ts-pin" />
        </div>
      )}
    </div>
  );
}

function Body({ t, i, total, open }) {
  const pad = (v) => String(v).padStart(2, "0");
  const no = pad(i + 1);
  const copyId = useId();
  return (
    <>
      <Photo t={t} i={i} />
      <div className="ts-panel">
        <div className="ts-meta">
          <p className="ts-index">
            Dossier <b>{no}</b> / {pad(total)}
          </p>
          <span className="ts-class">
            <i />
            Classified
          </span>
        </div>
        <h3 className="ts-title">{t.title}</h3>
        {t.subtitle && <p className="ts-subtitle">{t.subtitle}</p>}
        <span className="ts-sep" aria-hidden />
        {/* the whole card toggles on click (click bubbles up from this button too, so keyboard users get it as well) */}
        <button type="button" className="ts-toggle" aria-expanded={open} aria-controls={copyId}>
          <span className="ts-toggle-icon" aria-hidden />
          {open ? "Close case file" : "Open case file"}
        </button>
        <div className="ts-reveal" id={copyId}>
          <div>
            <RichContent text={t.desc} className="ts-copy" />
          </div>
        </div>
        <div className="ts-foot">
          <span>
            Ref {t.ref}-{no}
          </span>
          <span>Moriarty 2K27</span>
        </div>
        <span className="ts-num" aria-hidden>
          {no}
        </span>
      </div>
    </>
  );
}

/* the scroll animation below is unchanged from the original */
function StackCard({ t, i, n, progress }) {
  const [open, setOpen] = useState(false);
  const scale = useTransform(progress, [i / n, 1], [1, 1 - (n - 1 - i) * 0.05]);
  const dim = useTransform(progress, [i / n, (i + 1) / n], [0, 0.6]);
  return (
    <div className="ts-sticky">
      <motion.article
        className="ts-card"
        data-open={open}
        onClick={() => setOpen((o) => !o)}
        style={{ ...face(t), scale, top: i * 26, transformOrigin: "top center" }}
      >
        <Body t={t} i={i} total={n} open={open} />
        <motion.div className="ts-dim" aria-hidden style={{ opacity: dim }} />
      </motion.article>
    </div>
  );
}

function StaticCard({ t, i, n }) {
  const [open, setOpen] = useState(false);
  return (
    <article
      className="ts-card ts-card-static"
      data-open={open}
      onClick={() => setOpen((o) => !o)}
      style={face(t)}
    >
      <Body t={t} i={i} total={n} open={open} />
    </article>
  );
}

function ThemeStack({ items }) {
  const ref = useRef(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end end"] });
  const n = items.length;
  return reduce ? (
    <div className="ts-list">
      {items.map((t, i) => (
        <StaticCard key={t.key} t={t} i={i} n={n} />
      ))}
    </div>
  ) : (
    <div ref={ref} className="ts-stack" style={{ height: `${n * 100 + 60}vh` }}>
      {items.map((t, i) => (
        <StackCard key={t.key} t={t} i={i} n={n} progress={scrollYProgress} />
      ))}
    </div>
  );
}

function Theme({ themes }) {
  const [track, setTrack] = useState(null);
  const pickerRef = useRef(null);
  const reduce = useReducedMotion();
  const all = useMemo(() => normalizeThemes(themes ?? DEFAULT_THEMES), [themes]);
  const items = useMemo(() => (track ? all.filter((t) => t.track === track) : []), [all, track]);

  useEffect(() => {
    // Recalculate downstream GSAP ScrollTriggers (e.g. Timeline) once the stack container mounts/resizes
    const id = requestAnimationFrame(() => {
      ScrollTrigger.refresh();
    });
    return () => cancelAnimationFrame(id);
  }, [track, items.length]);

  const choose = (key) => {
    setTrack(key);
    /* always return to the picker so the new stack starts from its first card */
    requestAnimationFrame(() =>
      pickerRef.current?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" })
    );
  };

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

        {!track && <p className="ts-hint">Select a track to open its case files.</p>}

        {track &&
          (items.length === 0 ? (
            <div className="ts-empty" role="status">
              <p className="ts-empty-title">No themes announced</p>
              <p className="ts-empty-copy">
                The case files for this track are still sealed. Check back soon.
              </p>
            </div>
          ) : (
            <ThemeStack key={track} items={items} />
          ))}
      </div>
    </section>
  );
}

export { Theme as default };