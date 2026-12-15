import { useEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import "./Hero.css";
import IntroVideo from "./IntroVideo";
import Preloader from "./Preloader";
import BinaryBackground from "./BinaryBackground";
import HeroLogo from "./HeroLogo";
import HeroActions from "./HeroActions";
import { T, at } from "./timeline";
import { preloadLogo } from "./logoLayers";
function Hero() {
  const reduceMotion = useReducedMotion();
  const [revealed, setRevealed] = useState(false);
  const [introDone, setIntroDone] = useState(false);
  const videoRef = useRef(null);
  const [playIntro, setPlayIntro] = useState(false);
  const [preloaderGone, setPreloaderGone] = useState(false);
  const onBufferDecision = (introOk) => {
    if (introOk) {
      setPlayIntro(true);
      return;
    }
    const v = videoRef.current;
    if (v) {
      v.pause();
      v.removeAttribute("src");
      v.load();
    }
    setIntroDone(true);
    setRevealed(true);
  };
  useEffect(() => {
    preloadLogo();
  }, []);
  const skipIntro = reduceMotion === true;
  const heroVisible = revealed || skipIntro;
  useEffect(() => {
    const root = document.documentElement;
    if (skipIntro) {
      root.dataset.heroIntro = "done";
      return;
    }
    if (!heroVisible) {
      root.dataset.heroIntro = "playing";
      return;
    }
    const id = window.setTimeout(() => {
      root.dataset.heroIntro = "done";
      window.dispatchEvent(new Event("hero:intro-done"));
    }, T.navbar * 1e3);
    return () => window.clearTimeout(id);
  }, [heroVisible, skipIntro]);
  useEffect(() => () => void (document.documentElement.dataset.heroIntro = "done"), []);
  return <section id="hero" className="hero" aria-labelledby="hero-heading">
      {!skipIntro && !introDone && <IntroVideo videoRef={videoRef} play={playIntro} onReveal={() => setRevealed(true)} onDone={() => setIntroDone(true)} />}
      {!skipIntro && !preloaderGone && <Preloader videoRef={videoRef} onDecision={onBufferDecision} onGone={() => setPreloaderGone(true)} />}

      {
    /* Sparse rain: invisible until the silhouette/2K27 stage, then fades in. */
  }
      <BinaryBackground active={heroVisible} />

      {heroVisible && <>
          <motion.div
    className="hero-vignette"
    aria-hidden="true"
    initial={{ opacity: reduceMotion ? 1 : 0 }}
    animate={{ opacity: 1 }}
    transition={{ delay: at(reduceMotion, T.rain), duration: at(reduceMotion, T.rainDur), ease: "easeOut" }}
  />
          <div className="hero-content">
            <HeroLogo />
            <HeroActions />
          </div>
          <motion.a
    className="scroll-cue"
    href="#about"
    initial={{ opacity: 0 }}
    animate={{ opacity: 1 }}
    transition={{ delay: at(reduceMotion, T.scrollCue), duration: 0.8 }}
  >
            <span>SCROLL TO UNCOVER THE MYSTERY</span>
            <i aria-hidden="true">↓</i>
          </motion.a>
        </>}
    </section>;
}
export {
  Hero as default
};
