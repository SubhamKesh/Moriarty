import { useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import { T } from "./timeline";
const SRC = "/assets/intro/intro.mp4";
const POSTER = "/assets/intro/intro-poster.jpg";
const REVEAL_AT = 9.5;
const FADE = T.videoFade;
const SKIP_FADE = 0.8;
const GIVE_UP_AFTER_MS = 6e3;
function IntroVideo({ videoRef, play, onReveal, onDone }) {
  const revealedRef = useRef(false);
  const startedRef = useRef(false);
  const [fading, setFading] = useState(false);
  const [fadeDur, setFadeDur] = useState(FADE);
  const reveal = () => {
    if (revealedRef.current) return;
    revealedRef.current = true;
    const v = videoRef.current;
    if (v && v.currentTime < REVEAL_AT - 0.3) setFadeDur(SKIP_FADE);
    setFading(true);
    onReveal();
  };
  useEffect(() => {
    document.body.style.overflow = fading ? "" : "hidden";
    return () => {
      document.body.style.overflow = "";
    };
  }, [fading]);
  useEffect(() => {
    if (!play) return;
    videoRef.current?.play().catch(reveal);
    const giveUp = window.setTimeout(() => {
      if (!startedRef.current) reveal();
    }, GIVE_UP_AFTER_MS);
    return () => window.clearTimeout(giveUp);
  }, [play]);
  useEffect(() => {
    if (!play) return;
    let raf = 0;
    const check = () => {
      const v = videoRef.current;
      if (v && v.currentTime >= REVEAL_AT) {
        reveal();
        return;
      }
      raf = window.requestAnimationFrame(check);
    };
    raf = window.requestAnimationFrame(check);
    return () => window.cancelAnimationFrame(raf);
  }, [play]);
  return <motion.div
    className="intro-overlay"
    initial={{ opacity: 1 }}
    animate={{ opacity: fading ? 0 : 1 }}
    transition={{ duration: fadeDur, ease: "easeInOut" }}
    style={{ pointerEvents: fading ? "none" : "auto" }}
    onAnimationComplete={() => {
      if (fading) onDone();
    }}
  >
      <video
    ref={videoRef}
    className="intro-video"
    src={SRC}
    poster={POSTER}
    muted
    playsInline
    preload="auto"
    aria-hidden="true"
    onPlaying={() => {
      startedRef.current = true;
    }}
    onEnded={reveal}
    onError={() => {
      if (play) reveal();
    }}
  />
      {play && !fading && <button type="button" className="intro-skip" onClick={reveal}>
          <span>Skip Intro</span>
          <span aria-hidden="true">»</span>
        </button>}
    </motion.div>;
}
export {
  IntroVideo as default
};
