import './faq-book.css'
import { useEffect, useRef, useState, type KeyboardEvent, type MouseEvent, type ReactNode } from 'react'
import { easeInOut, motion, useMotionTemplate, useMotionValueEvent, useReducedMotion, useScroll, useTransform, type MotionValue } from 'motion/react'
import { faqs } from '@/data/faqs'

type E = { k: 'intro' } | { k: 'faq'; n: number; q: string; a: string } | { k: 'note' } | { k: 'end' } | null
const pad = (n: number) => String(n).padStart(2, '0')
const faqPages: E[] = faqs.map((f, i) => ({ k: 'faq' as const, n: i + 1, q: f.question, a: f.answer }))

/* ---------- desktop (two-page spread) ---------- */
// An odd FAQ count would leave one page blank, so a note page fills the gap.
const content: E[] = [...faqPages, ...(faqPages.length % 2 === 1 ? [{ k: 'note' as const }] : [])]
const pairs = Array.from({ length: content.length / 2 }, (_, i) => [content[2 * i], content[2 * i + 1]] as [E, E])
const L = pairs.length
const C0 = 0.05 // front cover starts opening
const C1 = 0.3 // front cover fully open
const P1 = 0.82 // last content page turned (End page now on the right)
const P2 = 0.94 // End page turns, back cover shut, book closed
const SEG = (P1 - C1) / L
const stopsD = [0, C1, ...pairs.map((_, j) => C1 + (j + 1) * SEG), P2]

/* ---------- mobile (one page at a time) ---------- */
const itemsM: E[] = [{ k: 'intro' }, ...faqPages, { k: 'end' }]
const M = itemsM.length + 1 // cover + pages
const CM = 0.03
const SEGM = (0.97 - CM) / M
const aM = (j: number) => CM + j * SEGM
const stopsM = [0, ...Array.from({ length: M }, (_, j) => aM(j) + SEGM)]

// Back cover text. Edit these freely.
const quotes: [string, string][] = [
  ['“Every answer filed here was earned. Read carefully.”', 'Inspector, Baker Street Division'],
  ['“A clever mind leaves no question unanswered.”', 'Archivist, Moriarty Intelligence Department'],
  ['“If it isn’t on file, ask. Nothing escapes the record.”', 'Chief Clerk, Case Archive'],
]

function useWide() {
  const q = '(min-width: 820px)'
  const [w, setW] = useState(() => typeof window !== 'undefined' && window.matchMedia(q).matches)
  useEffect(() => {
    const m = window.matchMedia(q)
    const f = () => setW(m.matches)
    m.addEventListener('change', f)
    return () => m.removeEventListener('change', f)
  }, [])
  return w
}

function Page({ e, side }: { e: E; side: 'l' | 'r' }) {
  return (
    <div className={`bk-page bk-page-${side}`}>
      {e?.k === 'intro' && (
        <>
          <p className="bk-no">Moriarty Intelligence Department</p>
          <h3 className="bk-q">Case File: Questions</h3>
          <i className="bk-rule" />
          <p className="bk-a">Everything the inspector is asked most often, filed in order. Turn the page.</p>
          <span className="bk-stamp">Confidential</span>
        </>
      )}
      {e?.k === 'faq' && (
        <>
          <p className="bk-no">File {pad(e.n)}</p>
          <h3 className="bk-q">{e.q}</h3>
          <i className="bk-rule" />
          <p className="bk-a">{e.a}</p>
          <span className="bk-folio">{pad(e.n)}</span>
        </>
      )}
      {e?.k === 'note' && (
        <>
          <p className="bk-no">Further inquiries</p>
          <h3 className="bk-q">Still have a question?</h3>
          <i className="bk-rule" />
          <p className="bk-a">Can’t find your answer in the file? Ask the organisers directly and it will be added to the case.</p>
          <span className="bk-stamp">Unsolved</span>
        </>
      )}
      {e?.k === 'end' && (
        <div className="bk-endpage">
          <p className="bk-no">Moriarty Intelligence Department</p>
          <h3 className="bk-q">End of FAQs</h3>
          <i className="bk-rule" />
          <p className="bk-a">Every question on file has been answered. The case is now closed.</p>
          <span className="bk-seal bk-seal-end">M</span>
          <span className="bk-stamp">Case Closed</span>
        </div>
      )}
      <span className="bk-stain" aria-hidden />
    </div>
  )
}

const Corners = () => (
  <>
    <span className="bk-c bk-c1" /><span className="bk-c bk-c2" /><span className="bk-c bk-c3" /><span className="bk-c bk-c4" />
  </>
)

const Cover = () => (
  <div className="bk-cover">
    <Corners />
    <p className="bk-cover-eyebrow">Moriarty Intelligence Department</p>
    <p className="bk-cover-title">FAQ</p>
    <p className="bk-cover-sub">Frequently Asked Questions</p>
    <span className="bk-seal">M</span>
    <p className="bk-cover-hint">▸ Scroll or tap to open ◂</p>
  </div>
)

// dark inside of the front cover (seen mid-turn on mobile)
const Endpaper = () => <div className="bk-endpaper" />

const BackCover = () => (
  <div className="bk-cover bk-backcover">
    <Corners />
    <span className="bk-spine" />
    <div className="bk-quotes">
      {quotes.map(([q, a]) => (
        <figure key={a}>
          <blockquote>{q}</blockquote>
          <figcaption>— {a}</figcaption>
        </figure>
      ))}
    </div>
    <div className="bk-logo"><span className="bk-seal">M</span><span>MORIARTY 2K27</span></div>
    <div className="bk-barcode"><span className="bk-bars" /><span className="bk-code">FAQ-001 · 2K27</span></div>
  </div>
)

function Leaf({ i, m, a, b, p, front, back }: { i: number; m: number; a: number; b: number; p: MotionValue<number>; front: ReactNode; back: ReactNode }) {
  const rot = useTransform(p, [a, b], [0, -180], { ease: easeInOut })
  const transform = useMotionTemplate`perspective(2600px) rotateY(${rot}deg)`
  const zIndex = useTransform(p, (v) => (v > (a + b) / 2 ? i : m - i) + 1)
  return (
    <motion.div className="bk-leaf" style={{ transform, zIndex }}>
      <div className="bk-face">{front}</div>
      <div className="bk-face bk-back">{back}</div>
    </motion.div>
  )
}

// mobile: a full-width page hinged on the left that turns away and fades out
function LeafS({ i, m, a, b, p, front, back }: { i: number; m: number; a: number; b: number; p: MotionValue<number>; front: ReactNode; back: ReactNode }) {
  const rot = useTransform(p, [a, b], [0, -180], { ease: easeInOut })
  const transform = useMotionTemplate`perspective(1800px) rotateY(${rot}deg)`
  const opacity = useTransform(p, [a + (b - a) * 0.8, b], [1, 0])
  return (
    <motion.div className="bk-wrap-s" style={{ opacity, zIndex: m - i + 1 }}>
      <motion.div className="bk-leaf bk-leaf-s" style={{ transform }}>
        <div className="bk-face">{front}</div>
        <div className="bk-face bk-back">{back}</div>
      </motion.div>
    </motion.div>
  )
}

export default function FAQ() {
  const ref = useRef<HTMLElement>(null)
  const reduce = useReducedMotion()
  const wide = useWide()
  const { scrollYProgress: p } = useScroll({ target: ref, offset: ['start start', 'end end'] })

  // desktop: closed -> open -> closed again; the book re-centres each time
  const x = useTransform(p, [C0, C1, P1, P2], ['-25%', '0%', '0%', '25%'], { ease: easeInOut })
  const rx = useTransform(p, [0, C1], [14, 0], { ease: easeInOut })
  const ry = useTransform(p, [0, C1], [-12, 0], { ease: easeInOut })
  const transformD = useMotionTemplate`perspective(2200px) rotateX(${rx}deg) rotateY(${ry}deg) translateX(${x})`
  // mobile: slight tilt that settles as the cover opens
  const rxm = useTransform(p, [0, aM(0) + SEGM], [12, 0], { ease: easeInOut })
  const transformM = useMotionTemplate`perspective(1800px) rotateX(${rxm}deg)`
  const hintOpacity = useTransform(p, [0, 0.04], [1, 0])
  // the blank right-hand page under the leaves fades away as the book closes
  const baseOpacity = useTransform(p, [P1 - 0.04, P1], [1, 0])

  const stops = wide ? stopsD : stopsM
  const [s, setS] = useState(0)
  useMotionValueEvent(p, 'change', (v) => {
    let idx = 0
    stopsD.forEach((st, i) => { if (Math.abs(st - v) < Math.abs(stopsD[idx] - v)) idx = i })
    setS(idx)
  })

  // slow, custom-eased page turn for taps / arrow keys (browser smooth-scroll speed can't be set)
  const rafId = useRef(0)
  const TURN_MS = 1100 // raise = slower
  useEffect(() => {
    const stop = () => cancelAnimationFrame(rafId.current)
    window.addEventListener('wheel', stop, { passive: true })
    window.addEventListener('touchstart', stop, { passive: true })
    return () => {
      window.removeEventListener('wheel', stop)
      window.removeEventListener('touchstart', stop)
      cancelAnimationFrame(rafId.current)
    }
  }, [])

  const goTo = (v: number) => {
    const el = ref.current
    if (!el) return
    const top = el.getBoundingClientRect().top + window.scrollY
    const target = top + v * (el.offsetHeight - window.innerHeight)
    if (reduce) { window.scrollTo({ top: target }); return }
    cancelAnimationFrame(rafId.current)
    const from = window.scrollY
    const t0 = performance.now()
    const tick = (now: number) => {
      const k = Math.min((now - t0) / TURN_MS, 1)
      const e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2
      window.scrollTo(0, from + (target - from) * e)
      if (k < 1) rafId.current = requestAnimationFrame(tick)
    }
    rafId.current = requestAnimationFrame(tick)
  }
  const step = (d: 1 | -1) => {
    const cur = p.get()
    let idx = 0
    stops.forEach((st, i) => { if (Math.abs(st - cur) < Math.abs(stops[idx] - cur)) idx = i })
    goTo(stops[Math.min(Math.max(idx + d, 0), stops.length - 1)])
  }
  const onClick = (e: MouseEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    const rel = (e.clientX - r.left) / r.width
    if (wide) step(rel < 0.5 && p.get() > C1 - 0.02 ? -1 : 1)
    else step(rel < 0.33 ? -1 : 1)
  }
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowRight' || e.key === 'Enter' || e.key === ' ') { e.preventDefault(); step(1) }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); step(-1) }
  }

  const label = 'FAQ case file. Scroll, tap, or use the arrow keys to turn pages.'

  if (!wide) {
    return (
      <section id="faq" ref={ref} className="bk-section" style={{ height: `calc(100svh + ${M * 100}svh)` }}>
        <div className="bk-stage">
          <div className="bk-bg" aria-hidden><span className="bk-bg-l">♚</span><span className="bk-bg-r">♞</span></div>
          <p className="bk-eyebrow">Case Archive · Chapter II</p>
          <h2 className="bk-title">Questions for the Inspector</h2>
          <motion.div className="bk bk-m" style={{ transform: transformM }} role="group" tabIndex={0} aria-label={label} onClick={onClick} onKeyDown={onKey}>
            <span className="bk-ground" aria-hidden />
            <div className="bk-base bk-base-s"><BackCover /></div>
            <LeafS i={0} m={M} a={aM(0)} b={aM(0) + SEGM} p={p} front={<Cover />} back={<Endpaper />} />
            {itemsM.map((e, j) => (
              <LeafS key={j} i={j + 1} m={M} a={aM(j + 1)} b={aM(j + 1) + SEGM} p={p} front={<Page e={e} side="r" />} back={<Page e={null} side="l" />} />
            ))}
          </motion.div>
          <motion.p className="bk-hint" style={{ opacity: hintOpacity }}>Scroll down to open the file</motion.p>
        </div>
      </section>
    )
  }

  const m = L + 2
  return (
    <section id="faq" ref={ref} className="bk-section" style={{ height: `calc(100svh + ${(L + 2) * 135}svh)` }}>
      <div className="bk-stage">
        <div className="bk-bg" aria-hidden><span className="bk-bg-l">♚</span><span className="bk-bg-r">♞</span></div>

        <ol className="bk-rail" aria-hidden>
          {faqs.map((_, i) => {
            const n = i + 1
            return <li key={n} className={n === 2 * s - 2 || n === 2 * s - 1 ? 'is-on' : ''}>File {pad(n)}</li>
          })}
        </ol>

        <aside className="bk-note" aria-hidden>
          <p className="bk-no">Inspector’s note</p>
          <p className="bk-note-text">Can’t find your answer? Ask the organisers directly.</p>
          <span className="bk-stamp">Unsolved</span>
        </aside>

        <p className="bk-eyebrow">Case Archive · Chapter II</p>
        <h2 className="bk-title">Frequently Asked Questions</h2>

        <motion.div className="bk" style={{ transform: transformD }} role="group" tabIndex={0} aria-label={label} onClick={onClick} onKeyDown={onKey}>
          <span className="bk-ground" aria-hidden />
          <motion.div className="bk-base" style={{ opacity: baseOpacity }}><Page e={null} side="r" /></motion.div>
          <Leaf i={0} m={m} a={C0} b={C1} p={p} front={<Cover />} back={<Page e={{ k: 'intro' }} side="l" />} />
          {pairs.map(([f, b], j) => (
            <Leaf key={j} i={j + 1} m={m} a={C1 + j * SEG} b={C1 + (j + 1) * SEG} p={p} front={<Page e={f} side="r" />} back={<Page e={b} side="l" />} />
          ))}
          {/* End of FAQs is the front of the last leaf; turning it closes the book */}
          <Leaf i={L + 1} m={m} a={P1} b={P2} p={p} front={<Page e={{ k: 'end' }} side="r" />} back={<BackCover />} />
        </motion.div>

        <motion.p className="bk-hint" style={{ opacity: hintOpacity }}>Scroll down to open the file</motion.p>
      </div>
    </section>
  )
}