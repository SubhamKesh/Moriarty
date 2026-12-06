import { motion, useReducedMotion } from 'motion/react'
import { T, at } from './timeline'

/** Hidden from view but still read by screen readers and search engines (the page needs one h1). */
const visuallyHidden = {
  position: 'absolute',
  width: 1,
  height: 1,
  margin: -1,
  padding: 0,
  overflow: 'hidden',
  clip: 'rect(0 0 0 0)',
  whiteSpace: 'nowrap',
  border: 0,
} as const

export default function HeroActions() {
  const reduceMotion = useReducedMotion()
  return (
    <motion.div
      className="hero-copy"
      initial={{ opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: at(reduceMotion, T.copy), duration: 0.75 }}
    >
      {/* The tagline, kicker and description were removed from the page. The heading stays for accessibility/SEO. */}
      <h1 id="hero-heading" style={visuallyHidden}>Moriarty 2K27</h1>
      <div className="hero-buttons">
        <a className="button button-primary" href="#register">Enter the game <span aria-hidden="true">↗</span></a>
        <a className="button button-secondary" href="#about">Explore Moriarty</a>
      </div>
    </motion.div>
  )
}