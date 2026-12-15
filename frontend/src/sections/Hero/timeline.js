const K27_START = 4.8;
const K27_DUR = 1.4;
const T = {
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
  navbar: 6.3
};
const at = (reduce, seconds) => reduce ? 0 : seconds;
export {
  T,
  at
};
