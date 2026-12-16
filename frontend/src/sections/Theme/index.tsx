import { useRef, useState, type CSSProperties } from 'react'
import { motion, useReducedMotion, useScroll, useTransform, type MotionValue } from 'motion/react'
import { SCENES } from './ThemeScenes'
import './theme-stack.css'

/*
  PHOTOS: each theme shows a vintage polaroid (public/themes/*.webp) on top of the built-in noir
  illustration (ThemeScenes.ts), which acts as the backdrop. The polaroid is shown untouched
  (no filters), slightly tilted and pinned to the board. If a file is missing, the illustration shows instead.
*/
const THEMES = [
  { title: 'Artificial Intelligence', subtitle: "Moriarty's Intelligence Engine", ref: 'MOR-AI', scene: 'ai', photo: '/themes/ai.webp', desc: 'Develop intelligent solutions using AI, machine learning and automation to solve complex real-world challenges.' },
  { title: 'Cybersecurity', subtitle: 'The Shadow Protocol', ref: 'MOR-CY', scene: 'cyber', photo: '/themes/cybersecurity.webp', desc: 'Engineer advanced security solutions to identify vulnerabilities, protect digital systems and strengthen cyber defence.' },
  { title: 'Blockchain & Web3', subtitle: 'The Decentralized Network', ref: 'MOR-BC', scene: 'chain', photo: '/themes/blockchain.webp', desc: 'Build secure decentralized applications and explore innovative blockchain-powered digital ecosystems.' },
  { title: 'Robotics & IoT', subtitle: 'The Automation Syndicate', ref: 'MOR-RB', scene: 'robot', photo: '/themes/robotics.webp', desc: 'Connect intelligent machines, smart devices and embedded systems to create next-generation automation solutions.' },
  { title: 'FinTech & Data Science', subtitle: 'The Algorithm of Power', ref: 'MOR-FD', scene: 'fin', photo: '/themes/fintech.webp', desc: 'Transform financial technology through predictive analytics, intelligent algorithms and data-driven innovation.' },
  { title: 'Sustainable Technology', subtitle: 'The Green Intelligence Initiative', ref: 'MOR-ST', scene: 'earth', photo: '/themes/sustainable.webp', desc: 'Create technology-driven solutions for environmental challenges, resource optimization and sustainable development.' },
]
type T = (typeof THEMES)[number]

const face = (_t: T) => ({
  background: 'radial-gradient(ellipse at 85% 0%, rgb(116 19 25 / 0.22), transparent 55%), #141011',
})

function Photo({ t, i }: { t: T; i: number }) {
  const [ok, setOk] = useState(true)
  // alternate the tilt so neighbouring cards feel hand-placed
  const tilt = i % 2 === 0 ? '-3deg' : '3deg'
  return (
    <div className="ts-photo" aria-hidden style={{ '--tilt': tilt } as CSSProperties}>
      <span className="ts-scene" dangerouslySetInnerHTML={{ __html: SCENES[t.scene] }} />
      <span className="ts-tone" />
      <span className="ts-rim" />
      <span className="ts-grain" />
      <span className="ts-vig" />
      {ok && (
        <div className="ts-polaroid">
          <img src={t.photo} alt="" loading="lazy" onError={() => setOk(false)} />
          <span className="ts-pin" />
        </div>
      )}
    </div>
  )
}

function Body({ t, i }: { t: T; i: number }) {
  const no = String(i + 1).padStart(2, '0')
  return (
    <>
      <Photo t={t} i={i} />
      <div className="ts-panel">
        <div className="ts-meta">
          <p className="ts-index">Dossier <b>{no}</b> / 06</p>
          <span className="ts-class"><i />Classified</span>
        </div>
        <h3 className="ts-title">{t.title}</h3>
        <p className="ts-subtitle">{t.subtitle}</p>
        <span className="ts-sep" aria-hidden />
        <p className="ts-copy">{t.desc}</p>
        <div className="ts-foot">
          <span>Ref {t.ref}-{no}</span>
          <span>Moriarty 2K27</span>
        </div>
        <span className="ts-num" aria-hidden>{no}</span>
      </div>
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