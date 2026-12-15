import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { motion } from "motion/react";
import { preloadLogo } from "./logoLayers";
const QUOTES = [
  { text: "You see, but you do not observe.", source: "A Scandal in Bohemia" },
  { text: "There is nothing more deceptive than an obvious fact.", source: "The Boscombe Valley Mystery" },
  { text: "He is the Napoleon of crime, Watson.", source: "The Final Problem" },
  { text: "Data! Data! Data! I can\u2019t make bricks without clay.", source: "The Copper Beeches" },
  { text: "Come, Watson, come! The game is afoot.", source: "The Abbey Grange" }
];
const MIN_MS = 2e3;
const MAX_MS = 3e3;
const BUFFER_TARGET = 0.5;
const QUOTE_IN = 0.4;
const LEAVE = 0.5;
const POLL_MS = 80;
function bufferedFraction(v) {
  if (!v || !Number.isFinite(v.duration) || v.duration <= 0) return 0;
  let end = 0;
  for (let i = 0; i < v.buffered.length; i += 1) {
    if (v.buffered.start(i) <= 0.1) end = Math.max(end, v.buffered.end(i));
  }
  return Math.min(1, end / v.duration);
}
function warmFonts() {
  const fonts = document.fonts;
  if (!fonts?.load) return;
  void Promise.all([
    fonts.load('500 32px "Cormorant Garamond"'),
    fonts.load('400 16px "DM Sans"'),
    fonts.load('600 16px "DM Sans"')
  ]).catch(() => void 0);
}
function Preloader({ videoRef, onDecision, onGone }) {
  const [quote] = useState(() => QUOTES[Math.floor(Math.random() * QUOTES.length)]);
  const [progress, setProgress] = useState(0);
  const [leaving, setLeaving] = useState(false);
  useEffect(() => {
    window.scrollTo(0, 0);
    const root = document.documentElement;
    root.style.overflow = "hidden";
    return () => {
      root.style.overflow = "";
    };
  }, []);
  useEffect(() => {
    const t0 = performance.now();
    const video = videoRef.current;
    let decided = false;
    let logoFrac = 0;
    let canPlayThrough = !!video && video.readyState >= 4;
    const onCanPlayThrough = () => {
      canPlayThrough = true;
    };
    video?.addEventListener("canplaythrough", onCanPlayThrough);
    void preloadLogo((done, total) => {
      logoFrac = done / total;
    });
    warmFonts();
    const decide = (introOk) => {
      if (decided) return;
      decided = true;
      window.clearInterval(id);
      setProgress(introOk ? 1 : Math.min(0.99, progressNow()));
      setLeaving(true);
      onDecision(introOk);
    };
    const videoPart = () => canPlayThrough ? 1 : Math.min(1, bufferedFraction(video) / BUFFER_TARGET);
    const progressNow = () => 0.85 * videoPart() + 0.15 * logoFrac;
    const tick = () => {
      const t = performance.now() - t0;
      if (video?.error) return decide(false);
      const ok = canPlayThrough || bufferedFraction(video) >= BUFFER_TARGET;
      setProgress(progressNow());
      if (t >= MAX_MS) decide(ok);
      else if (t >= MIN_MS && ok) decide(true);
    };
    const id = window.setInterval(tick, POLL_MS);
    return () => {
      decided = true;
      window.clearInterval(id);
      video?.removeEventListener("canplaythrough", onCanPlayThrough);
    };
  }, []);
  return createPortal(
    <motion.div
      className="preloader"
      role="status"
      aria-label="Loading"
      initial={{ opacity: 1 }}
      animate={{ opacity: leaving ? 0 : 1 }}
      transition={{ duration: LEAVE, ease: "easeInOut" }}
      style={{ pointerEvents: leaving ? "none" : "auto" }}
      onAnimationComplete={() => {
        if (leaving) onGone();
      }}
    >
      <div className="pre-stage">
        <motion.figure
      className="pre-quote"
      initial={{ opacity: 0, filter: "blur(8px)", y: 6 }}
      animate={{ opacity: 1, filter: "blur(0px)", y: 0 }}
      transition={{ duration: QUOTE_IN, ease: "easeOut" }}
    >
          <blockquote className="pre-quote-text">&ldquo;{quote.text}&rdquo;</blockquote>
          <figcaption className="pre-quote-src">{quote.source}</figcaption>
        </motion.figure>
      </div>

      <div className="pre-loader" aria-hidden="true">
        <div className="pre-track">
          <div className="pre-fill" style={{ transform: `scaleX(${progress})` }} />
        </div>
        <p className="pre-label">Gathering evidence &middot; {Math.round(progress * 100)}%</p>
      </div>
    </motion.div>,
    document.body
  );
}
export {
  Preloader as default
};
