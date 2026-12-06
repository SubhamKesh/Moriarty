import { useEffect, useRef, useState } from 'react'
import { motion, useReducedMotion } from 'motion/react'
import './Hero.css'
import IntroVideo from './IntroVideo'
import Preloader from './Preloader'
import BinaryBackground from './BinaryBackground'
import HeroLogo from './HeroLogo'
import HeroActions from './HeroActions'
import { T, at } from './timeline'
import { preloadLogo } from './logoLayers'

export default function Hero() {
  const reduceMotion = useReducedMotion()
  // 1) intro video plays full-screen  2) as it fades out, the hero mounts and its
  // timeline starts (binary rain -> falling letters -> lens -> 2K27 ...)
  const [revealed, setRevealed] = useState(false)
  const [introDone, setIntroDone] = useState(false)

  // Order of play: preloader (a quote, max 2s) -> intro video -> logo sequence.
  // The intro video is mounted from the start and buffers underneath the preloader. If enough of it
  // is buffered within 2s it plays; otherwise the intro is skipped and the logo sequence starts.
  const videoRef = useRef<HTMLVideoElement>(null)
  const [playIntro, setPlayIntro] = useState(false)
  const [preloaderGone, setPreloaderGone] = useState(false)
  const onBufferDecision = (introOk: boolean) => {
    if (introOk) {
      setPlayIntro(true)
      return
    }
    // not enough of the video in time: stop downloading it and go straight to the logo
    const v = videoRef.current
    if (v) {
      v.pause()
      v.removeAttribute('src')
      v.load()
    }
    setIntroDone(true)
    setRevealed(true)
  }

  // Warm the logo images while the intro video plays, so the hand-off has nothing left to load.
  useEffect(() => {
    preloadLogo()
  }, [])

  const skipIntro = reduceMotion === true
  const heroVisible = revealed || skipIntro

  // Hide the site navbar until the intro sequence is over. We only flip a flag on <html>
  // (data-hero-intro = playing | done) and fire a `hero:intro-done` event; Hero.css does the hiding.
  useEffect(() => {
    const root = document.documentElement
    if (skipIntro) {
      root.dataset.heroIntro = 'done'
      return
    }
    if (!heroVisible) {
      root.dataset.heroIntro = 'playing'
      return
    }
    const id = window.setTimeout(() => {
      root.dataset.heroIntro = 'done'
      window.dispatchEvent(new Event('hero:intro-done'))
    }, T.navbar * 1000)
    return () => window.clearTimeout(id)
  }, [heroVisible, skipIntro])
  // never leave the navbar hidden if the hero unmounts (route change)
  useEffect(() => () => void (document.documentElement.dataset.heroIntro = 'done'), [])

  return (
    <section id="hero" className="hero" aria-labelledby="hero-heading">
      {!skipIntro && !introDone && (
        <IntroVideo videoRef={videoRef} play={playIntro} onReveal={() => setRevealed(true)} onDone={() => setIntroDone(true)} />
      )}
      {!skipIntro && !preloaderGone && (
        <Preloader videoRef={videoRef} onDecision={onBufferDecision} onGone={() => setPreloaderGone(true)} />
      )}

      {/* Sparse rain: invisible until the silhouette/2K27 stage, then fades in. */}
      <BinaryBackground active={heroVisible} />

      {heroVisible && (
        <>
          <motion.div
            className="hero-vignette"
            aria-hidden="true"
            initial={{ opacity: reduceMotion ? 1 : 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: at(reduceMotion, T.rain), duration: at(reduceMotion, T.rainDur), ease: 'easeOut' }}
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
        </>
      )}
    </section>
  )
}