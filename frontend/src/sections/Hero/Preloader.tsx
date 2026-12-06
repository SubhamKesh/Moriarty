import { useEffect, useState, type RefObject } from 'react'
import { createPortal } from 'react-dom'
import { motion } from 'motion/react'
import { preloadLogo } from './logoLayers'

/**
 * The "buffer page": a black screen with ONE Sherlock Holmes line in Georgia/ivory, shown for at most
 * 3 seconds while the intro video buffers (paused) underneath.
 *
 *  - Ready = at least BUFFER_TARGET of the video is buffered, OR the browser says it can play the
 *    whole clip without stalling ("canplaythrough"). The rest keeps downloading while it plays.
 *  - Ready after MIN_MS -> go straight away. Not ready by MAX_MS -> skip the intro, show the logo.
 *  - A broken / missing video skips the intro immediately.
 *
 * The video is never downloaded in one go by us: the browser streams it as it plays (range requests),
 * which is why the file must be a "faststart" MP4 (see the notes in the chat).
 */

// All from Conan Doyle (public domain), kept short enough to read in about a second.
type Quote = { text: string; source: string }
const QUOTES: Quote[] = [
  { text: 'You see, but you do not observe.', source: 'A Scandal in Bohemia' },
  { text: 'There is nothing more deceptive than an obvious fact.', source: 'The Boscombe Valley Mystery' },
  { text: 'He is the Napoleon of crime, Watson.', source: 'The Final Problem' },
  { text: 'Data! Data! Data! I can\u2019t make bricks without clay.', source: 'The Copper Beeches' },
  { text: 'Come, Watson, come! The game is afoot.', source: 'The Abbey Grange' },
]

const MIN_MS = 2000 // long enough to read the quote, even if everything is ready instantly
const MAX_MS = 3000 // hard limit: decide now (intro if ready, otherwise skip it)
const BUFFER_TARGET = 0.5 // fraction of the video that must be buffered
const QUOTE_IN = 0.4 // seconds
const LEAVE = 0.5 // seconds: the black fades away (starts at the decision)
const POLL_MS = 80

/** How much of the video (0..1) is buffered from the very start. */
function bufferedFraction(v: HTMLVideoElement | null): number {
  if (!v || !Number.isFinite(v.duration) || v.duration <= 0) return 0
  let end = 0
  for (let i = 0; i < v.buffered.length; i += 1) {
    if (v.buffered.start(i) <= 0.1) end = Math.max(end, v.buffered.end(i))
  }
  return Math.min(1, end / v.duration)
}

/** The hero's own fonts are only requested when first used, so ask for them up front (fire and forget). */
function warmFonts() {
  const fonts = document.fonts
  if (!fonts?.load) return
  void Promise.all([
    fonts.load('500 32px "Cormorant Garamond"'),
    fonts.load('400 16px "DM Sans"'),
    fonts.load('600 16px "DM Sans"'),
  ]).catch(() => undefined)
}

type Props = {
  /** The intro's <video>, buffering (paused) underneath us. */
  videoRef: RefObject<HTMLVideoElement | null>
  /** Called once: `true` = play the intro video now, `false` = skip the intro and show the logo. */
  onDecision: (introOk: boolean) => void
  /** The black screen has fully faded out and can be removed. */
  onGone: () => void
}

export default function Preloader({ videoRef, onDecision, onGone }: Props) {
  const [quote] = useState(() => QUOTES[Math.floor(Math.random() * QUOTES.length)])
  const [progress, setProgress] = useState(0)
  const [leaving, setLeaving] = useState(false)

  // Freeze the page behind us (html, so it doesn't clash with the scroll lock IntroVideo puts on body).
  useEffect(() => {
    window.scrollTo(0, 0)
    const root = document.documentElement
    root.style.overflow = 'hidden'
    return () => {
      root.style.overflow = ''
    }
  }, [])

  useEffect(() => {
    const t0 = performance.now()
    const video = videoRef.current
    let decided = false
    let logoFrac = 0
    let canPlayThrough = !!video && video.readyState >= 4 // HAVE_ENOUGH_DATA

    const onCanPlayThrough = () => {
      canPlayThrough = true
    }
    video?.addEventListener('canplaythrough', onCanPlayThrough)

    // The logo PNGs are needed either way (they are the hero), so start them straight away.
    void preloadLogo((done, total) => {
      logoFrac = done / total
    })
    warmFonts()

    const decide = (introOk: boolean) => {
      if (decided) return
      decided = true
      window.clearInterval(id)
      setProgress(introOk ? 1 : Math.min(0.99, progressNow()))
      setLeaving(true)
      onDecision(introOk)
    }
    const videoPart = () => (canPlayThrough ? 1 : Math.min(1, bufferedFraction(video) / BUFFER_TARGET))
    const progressNow = () => 0.85 * videoPart() + 0.15 * logoFrac

    const tick = () => {
      const t = performance.now() - t0
      if (video?.error) return decide(false) // missing or unreadable file: skip the intro right away
      const ok = canPlayThrough || bufferedFraction(video) >= BUFFER_TARGET
      setProgress(progressNow())
      if (t >= MAX_MS) decide(ok)
      else if (t >= MIN_MS && ok) decide(true)
    }
    const id = window.setInterval(tick, POLL_MS)

    return () => {
      decided = true
      window.clearInterval(id)
      video?.removeEventListener('canplaythrough', onCanPlayThrough)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Portal to <body> so it sits above everything, navbar included.
  return createPortal(
    <motion.div
      className="preloader"
      role="status"
      aria-label="Loading"
      initial={{ opacity: 1 }}
      animate={{ opacity: leaving ? 0 : 1 }}
      transition={{ duration: LEAVE, ease: 'easeInOut' }}
      style={{ pointerEvents: leaving ? 'none' : 'auto' }}
      onAnimationComplete={() => {
        if (leaving) onGone()
      }}
    >
      <div className="pre-stage">
        <motion.figure
          className="pre-quote"
          initial={{ opacity: 0, filter: 'blur(8px)', y: 6 }}
          animate={{ opacity: 1, filter: 'blur(0px)', y: 0 }}
          transition={{ duration: QUOTE_IN, ease: 'easeOut' }}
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
    document.body,
  )
}