import { useRef } from 'react'
import { motion, useReducedMotion, useScroll, useTransform, type MotionValue } from 'motion/react'
import './theme-stack.css'

const THEMES = [
  { title: 'Artificial Intelligence', subtitle: "Moriarty's Intelligence Engine", glyph: '♞', tint: '#351012', desc: 'Develop intelligent solutions using AI, machine learning and automation to solve complex real-world challenges.' },
  { title: 'Cybersecurity', subtitle: 'The Shadow Protocol', glyph: '♛', tint: '#430d15', desc: 'Engineer advanced security solutions to identify vulnerabilities, protect digital systems and strengthen cyber defence.' },
  { title: 'Blockchain & Web3', subtitle: 'The Decentralized Network', glyph: '♜', tint: '#211412', desc: 'Build secure decentralized applications and explore innovative blockchain-powered digital ecosystems.' },
  { title: 'Robotics & IoT', subtitle: 'The Automation Syndicate', glyph: '♚', tint: '#351012', desc: 'Connect intelligent machines, smart devices and embedded systems to create next-generation automation solutions.' },
  { title: 'FinTech & Data Science', subtitle: 'The Algorithm of Power', glyph: '♝', tint: '#171717', desc: 'Transform financial technology through predictive analytics, intelligent algorithms and data-driven innovation.' },
  { title: 'Sustainable Technology', subtitle: 'The Green Intelligence Initiative', glyph: '♙', tint: '#430d15', desc: 'Create technology-driven solutions for environmental challenges, resource optimization and sustainable development.' },
]
type T = (typeof THEMES)[number]

const face = (t: T) => ({
  background: `radial-gradient(ellipse at 80% 20%, ${t.tint}, transparent 62%), linear-gradient(135deg, rgb(255 255 255 / 0.02), transparent 34%), #11100f`,
})

function Body({ t, i }: { t: T; i: number }) {
  return (
    <>
      <span className="ts-glyph" aria-hidden>{t.glyph}</span>
      <p className="ts-index">Dossier {String(i + 1).padStart(2, '0')}</p>
      <h3 className="ts-title">{t.title}</h3>
      <p className="ts-subtitle">{t.subtitle}</p>
      <p className="ts-copy">{t.desc}</p>
    </>
  )
}

function StackCard({ t, i, n, progress }: { t: T; i: number; n: number; progress: MotionValue<number> }) {
  const scale = useTransform(progress, [i / n, 1], [1, 1 - (n - 1 - i) * 0.05])
  const dim = useTransform(progress, [i / n, (i + 1) / n], [0, 0.6])
  return (
    <div className="ts-sticky">
      <motion.article className="ts-card" style={{ ...face(t), scale, top: i * 26, transformOrigin: 'top center' }}>
        <Body t={t} i={i} />
        <motion.div className="ts-dim" aria-hidden style={{ opacity: dim }} />
      </motion.article>
    </div>
  )
}

export default function Theme() {
  const ref = useRef<HTMLDivElement>(null)
  const reduce = useReducedMotion()
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end end'] })
  const n = THEMES.length
  return (
    <section id="theme" aria-labelledby="ts-heading" className="ts-section">
      <div className="ts-inner">
        <header className="ts-header">
          <p className="ts-eyebrow"><span className="ts-line" />Case Archive · Chapter I</p>
          <h2 id="ts-heading" className="ts-heading">Hackathon Themes</h2>
          <p className="ts-desc">
            Explore six hackathon themes from the Moriarty archive.
            Choose a domain, investigate challenges and build solutions
            that make an impact.
          </p>
        </header>
        {reduce ? (
          <div className="ts-list">
            {THEMES.map((t, i) => <article key={t.title} className="ts-card ts-card-static" style={face(t)}><Body t={t} i={i} /></article>)}
          </div>
        ) : (
          <div ref={ref} style={{ height: `${n * 100}vh` }}>
            {THEMES.map((t, i) => <StackCard key={t.title} t={t} i={i} n={n} progress={scrollYProgress} />)}
          </div>
        )}
      </div>
    </section>
  )
}