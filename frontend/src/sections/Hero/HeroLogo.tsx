import { motion, useReducedMotion } from 'motion/react'
import FingerprintReveal from './FingerprintReveal'
import K27Brush from './K27Brush'
import { LAYERS, LETTER_ORDER, type Layer } from './logoLayers'
import { T, at } from './timeline'

const place = (l: Layer) => ({
  left: `${l.left}%`,
  top: `${l.top}%`,
  width: `${l.width}%`,
  height: `${l.height}%`,
})

export default function HeroLogo() {
  const reduce = useReducedMotion()
  return (
    <div className="logo-stage">
      <div className="logo-art-wrap" role="img" aria-label="Moriarty 2K27 — event logo">
        {/* 1. Backdrop: silhouette, Big Ben, smoke, case cards (appears AFTER the lens) */}
        <motion.img
          className="logo-layer"
          style={place(LAYERS.backdrop)}
          src={LAYERS.backdrop.src}
          alt=""
          aria-hidden="true"
          initial={{ opacity: reduce ? 1 : 0, y: reduce ? 0 : 14, scale: reduce ? 1 : 1.035 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ delay: at(reduce, T.backdrop), duration: at(reduce, T.backdropDur), ease: [0.22, 0.7, 0.2, 1] }}
        />

        {/* 2. Letters drift down into place one after another - soft, no impact, no shake. */}
        <div className="logo-letters">
          {LETTER_ORDER.map((key, i) => {
            const delay = at(reduce, T.letterStart + i * T.letterGap)
            return (
              <motion.img
                key={key}
                className="logo-layer logo-letter"
                style={place(LAYERS[key])}
                src={LAYERS[key].src}
                alt=""
                aria-hidden="true"
                fetchPriority="high"
                initial={{ opacity: reduce ? 1 : 0, y: reduce ? '0%' : '-32%' }}
                animate={{ opacity: 1, y: '0%' }}
                transition={{
                  delay,
                  // fade in over the first part of the fall, then keep settling with a long, soft ease-out
                  opacity: { delay, duration: at(reduce, T.letterDur * 0.55), ease: 'easeOut' },
                  y: { delay, duration: at(reduce, T.letterDur), ease: [0.22, 0.8, 0.25, 1] },
                }}
              />
            )
          })}
        </div>

        {/* 3. O → magnifying glass: handle extends, lens pulses, fingerprint scans in */}
        <FingerprintReveal />

        {/* 4. 2K27 is written last, one brush stroke at a time (see K27Brush.tsx) */}
        <K27Brush style={place(LAYERS.k27)} />
      </div>

      <motion.p
        className="logo-caption"
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: at(reduce, T.caption), duration: 0.7 }}
      >
        <span /> CASE FILE NO. 0027 <span />
      </motion.p>
    </div>
  )
}