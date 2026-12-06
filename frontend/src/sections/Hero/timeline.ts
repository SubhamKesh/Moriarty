/**
 * One place for the whole hero sequence (seconds, measured from the moment the red glow at the
 * end of the intro video starts to fade - see REVEAL_AT in IntroVideo.tsx).
 * Change a number here and everything downstream shifts with it.
 *
 *  0.00 -> 6.20  Red glow fades away slowly - it is still softly there behind the letters, the lens,
 *                the silhouette and the rain, and is completely gone only once 2K27 is fully written
 *  0.15 -> 2.45  M-O-R-I-A-R-T-Y drift down into place, one after another
 *  2.60 -> 3.40  O becomes a magnifying glass
 *  3.30 -> 4.10  fingerprint scans into the lens
 *  4.10 -> 5.20  silhouette rises  ... and the sparse binary rain fades in behind it
 *  4.80 -> 6.20  2K27 is written stroke by stroke with a brush (2, K, 2, 7)
 *  6.10 ->       caption, tagline + buttons, scroll cue, and finally the navbar
 */
const K27_START = 4.8
const K27_DUR = 1.4

export const T = {
  /**
   * How long the red glow takes to fade out (IntroVideo.tsx reads this). It is gone at the moment the
   * last stroke of 2K27 has been painted, so it lingers behind everything until then.
   */
  videoFade: K27_START + K27_DUR,

  letterStart: 0.15,
  letterGap: 0.2,
  letterDur: 0.9,

  lens: 2.6,
  lensDur: 0.8,

  fingerprint: 3.3,
  fingerprintDur: 0.8,

  backdrop: 4.1,
  backdropDur: 1.1,

  /** Binary rain fades in with the silhouette. */
  rain: 4.1,
  rainDur: 1.6,

  k27: K27_START,
  /** Brush strokes of 2K27 (see K27Brush.tsx) take this long in total. */
  k27Dur: K27_DUR,

  caption: 6.1,
  copy: 6.5,
  scrollCue: 7.2,

  /** Navbar slides in once the logo animation is finished. */
  navbar: 6.3,
} as const

/** With reduced motion everything is simply there from the start. */
export const at = (reduce: boolean | null, seconds: number) => (reduce ? 0 : seconds)