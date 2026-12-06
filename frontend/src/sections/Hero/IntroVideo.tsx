import { useEffect, useRef, useState, type RefObject } from 'react'
import { motion } from 'motion/react'
import { T } from './timeline'

/** Files live in frontend/public/assets/intro/ */
const SRC = '/assets/intro/intro.mp4'
const POSTER = '/assets/intro/intro-poster.jpg'

/**
 * Video time (seconds) at which the hand-off to the logo sequence begins. By ~9.5s the circuit lines
 * are gone and only the soft red glow is left on screen; from here the glow fades away while the
 * MORIARTY letters drift in on top of it. If you swap the video, scrub to the moment the glow is on
 * its own and put that time here.
 */
const REVEAL_AT = 9.5
/**
 * Length of the fade from the red glow to black. It stays softly visible behind the whole logo
 * sequence (letters, lens, silhouette) and is completely gone once 2K27 has finished writing.
 */
const FADE = T.videoFade
/** Skipping early: don't make people sit through the long glow fade. */
const SKIP_FADE = 0.8
/** If the video has not started playing after this long (slow network), skip it. */
const GIVE_UP_AFTER_MS = 6000

type Props = {
  /** The <video> element, shared with <Preloader>, which watches how much of it has buffered. */
  videoRef: RefObject<HTMLVideoElement | null>
  /** The video buffers (paused, hidden under the preloader) until this becomes true; then it plays. */
  play: boolean
  /** Fired when the cross-fade begins: the hero (binary rain + logo sequence) should start now. */
  onReveal: () => void
  /** Fired when the video is fully faded out and can be removed. */
  onDone: () => void
}

export default function IntroVideo({ videoRef, play, onReveal, onDone }: Props) {
  const revealedRef = useRef(false)
  const startedRef = useRef(false)
  const [fading, setFading] = useState(false)
  const [fadeDur, setFadeDur] = useState<number>(FADE)

  const reveal = () => {
    if (revealedRef.current) return
    revealedRef.current = true
    const v = videoRef.current
    if (v && v.currentTime < REVEAL_AT - 0.3) setFadeDur(SKIP_FADE) // skipped before the glow
    setFading(true)
    onReveal()
  }

  // No scrolling while the intro plays; unlock as soon as the cross-fade starts.
  useEffect(() => {
    document.body.style.overflow = fading ? '' : 'hidden'
    return () => {
      document.body.style.overflow = ''
    }
  }, [fading])

  useEffect(() => {
    if (!play) return
    // Autoplay blocked (e.g. iOS low-power mode)? Don't leave people on a frozen frame.
    videoRef.current?.play().catch(reveal)
    // Video too slow to load? Skip it rather than showing a black screen.
    const giveUp = window.setTimeout(() => {
      if (!startedRef.current) reveal()
    }, GIVE_UP_AFTER_MS)
    return () => window.clearTimeout(giveUp)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [play])

  // `timeupdate` only fires ~4x/second, which is too coarse for a frame-accurate hand-off,
  // so poll the playhead every animation frame until it reaches REVEAL_AT.
  useEffect(() => {
    if (!play) return
    let raf = 0
    const check = () => {
      const v = videoRef.current
      if (v && v.currentTime >= REVEAL_AT) {
        reveal()
        return
      }
      raf = window.requestAnimationFrame(check)
    }
    raf = window.requestAnimationFrame(check)
    return () => window.cancelAnimationFrame(raf)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [play])

  // Lives INSIDE the hero (z-index 0, under .hero-content) so the letters can land on top of the
  // video while it is still fading. The navbar is hidden during the intro, so it needn't cover it.
  return (
    <motion.div
      className="intro-overlay"
      initial={{ opacity: 1 }}
      animate={{ opacity: fading ? 0 : 1 }}
      transition={{ duration: fadeDur, ease: 'easeInOut' }}
      style={{ pointerEvents: fading ? 'none' : 'auto' }}
      onAnimationComplete={() => {
        if (fading) onDone()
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
          startedRef.current = true
        }}
        onEnded={reveal}
        onError={() => {
          if (play) reveal() // while it is only buffering, the preloader handles a broken video
        }}
      />
      {play && !fading && (
        <button type="button" className="intro-skip" onClick={reveal}>
          Skip intro
        </button>
      )}
    </motion.div>
  )
}