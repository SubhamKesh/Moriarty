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

const INTRO_SEEN_KEY = "moriarty_intro_seen";
let introSeenInMemory = false;

function hasSeenIntro() {
  if (introSeenInMemory) return true;
  try {
    return window.sessionStorage.getItem(INTRO_SEEN_KEY) === "1";
  } catch {
    return false;
  }
}

function markIntroSeen() {
  introSeenInMemory = true;
  try {
    window.sessionStorage.setItem(INTRO_SEEN_KEY, "1");
  } catch {
    // ignore storage restrictions
  }
}

function Hero() {
  const reduceMotion = useReducedMotion();
  const [alreadySeen] = useState(() => hasSeenIntro());
  const skipIntro = reduceMotion === true || alreadySeen;

  const [revealed, setRevealed] = useState(skipIntro);
  const [introDone, setIntroDone] = useState(skipIntro);
  const videoRef = useRef(null);
  const [playIntro, setPlayIntro] = useState(false);
  const [preloaderGone, setPreloaderGone] = useState(skipIntro);

  const onBufferDecision = (introOk) => {
    markIntroSeen();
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
    markIntroSeen();
    const id = window.setTimeout(() => {
      root.dataset.heroIntro = "done";
      window.dispatchEvent(new Event("hero:intro-done"));
    }, T.navbar * 1e3);
    return () => window.clearTimeout(id);
  }, [heroVisible, skipIntro]);

  useEffect(() => () => void (document.documentElement.dataset.heroIntro = "done"), []);

  return <section id="hero" className="hero" aria-labelledby="hero-heading">
      {!skipIntro && !introDone && <IntroVideo videoRef={videoRef} play={playIntro} onReveal={() => {
        markIntroSeen();
        setRevealed(true);
      }} onDone={() => {
        markIntroSeen();
        setIntroDone(true);
      }} />}
      {!skipIntro && !preloaderGone && <Preloader videoRef={videoRef} onDecision={onBufferDecision} onGone={() => setPreloaderGone(true)} />}

      {
    /* Sparse rain: invisible until the silhouette/2K27 stage, then fades in. */
  }
      <BinaryBackground active={heroVisible} />

      {heroVisible && <>
          <motion.div
    className="hero-vignette"
    aria-hidden="true"
    initial={{ opacity: reduceMotion || alreadySeen ? 1 : 0 }}
    animate={{ opacity: 1 }}
    transition={{ delay: at(reduceMotion || alreadySeen, T.rain), duration: at(reduceMotion || alreadySeen, T.rainDur), ease: "easeOut" }}
  />
          <div className="hero-content">
            <HeroLogo />
            <HeroActions />
          </div>
          <motion.a
    className="scroll-cue"
    href="#about"
    initial={{ opacity: alreadySeen ? 1 : 0 }}
    animate={{ opacity: 1 }}
    transition={{ delay: at(reduceMotion || alreadySeen, T.scrollCue), duration: alreadySeen ? 0 : 0.8 }}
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
