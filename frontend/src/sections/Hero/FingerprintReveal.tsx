import { motion, useReducedMotion } from 'motion/react'
import { HANDLE_PIVOT, LAYERS, LENS_BOX, type Layer } from './logoLayers'
import { T, at } from './timeline'

const place = (l: Layer) => ({
  left: `${l.left}%`,
  top: `${l.top}%`,
  width: `${l.width}%`,
  height: `${l.height}%`,
})

/**
 * The O becomes a magnifying glass:
 *   1. a red focus ring pulses out of the O
 *   2. the handle extends from the rim of the lens
 *   3. the fingerprint scans into the glass, top to bottom
 */
export default function FingerprintReveal() {
  const reduce = useReducedMotion()

  return (
    <>
      {/* focus pulse around the O */}
      {!reduce && (
        <motion.span
          className="lens-pulse"
          aria-hidden="true"
          style={place(LENS_BOX)}
          initial={{ opacity: 0, scale: 0.85 }}
          animate={{ opacity: [0, 0.9, 0], scale: [0.85, 1, 1.35] }}
          transition={{ delay: T.lens, duration: T.lensDur + 0.2, ease: 'easeOut' }}
        />
      )}

      {/* handle grows out of the lens rim */}
      <motion.img
        className="logo-layer"
        style={{ ...place(LAYERS.handle), transformOrigin: HANDLE_PIVOT }}
        src={LAYERS.handle.src}
        alt=""
        aria-hidden="true"
        initial={reduce ? { opacity: 1 } : { opacity: 0, scale: 0.05, rotate: -28 }}
        animate={{ opacity: 1, scale: 1, rotate: 0 }}
        transition={{ delay: at(reduce, T.lens + 0.15), duration: at(reduce, T.lensDur), ease: [0.2, 0.9, 0.25, 1.05] }}
      />

      {/* fingerprint scanned in from the top */}
      <div className="fingerprint-box" style={place(LAYERS.fingerprint)} aria-hidden="true">
        <motion.img
          className="fingerprint-img"
          src={LAYERS.fingerprint.src}
          alt=""
          initial={reduce ? { clipPath: 'inset(0 0 0% 0)', opacity: 1 } : { clipPath: 'inset(0 0 100% 0)', opacity: 0.4 }}
          animate={{ clipPath: 'inset(0 0 0% 0)', opacity: 1 }}
          transition={{ delay: at(reduce, T.fingerprint), duration: at(reduce, T.fingerprintDur), ease: 'easeInOut' }}
        />
        {!reduce && (
          <motion.span
            className="fingerprint-scan"
            initial={{ top: '0%', opacity: 0 }}
            animate={{ top: ['0%', '100%'], opacity: [0, 1, 1, 0] }}
            transition={{ delay: T.fingerprint, duration: T.fingerprintDur, ease: 'easeInOut' }}
          />
        )}
      </div>
    </>
  )
}
