import './faq-book.css'
import { memo, useCallback, useEffect, useRef, useState, type KeyboardEvent, type MouseEvent, type ReactNode } from 'react'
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

// Which "stop" (spread) shows File n?  stop 1 = intro | File 1, stop 2 = File 2 | File 3, ...
const stopForFile = (n: number) => Math.min(Math.floor(n / 2) + 1, L + 1)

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

// Three different torn-paper WebP textures (see ./assets), cycled so neighbouring pages never look identical.
const variantOf = (e: E) => (e?.k === 'faq' ? e.n % 3 : e?.k === 'intro' ? 1 : e?.k === 'note' ? 2 : 0)

const INTRO: E = { k: 'intro' }
const END: E = { k: 'end' }

const Page = memo(function Page({ e, side }: { e: E; side: 'l' | 'r' }) {
  return (
    <div className={`bk-page bk-page-${side} bk-v${variantOf(e)}`}>
      <span className="bk-paper" aria-hidden />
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
          <p className="bk-a">Haven't got your answer?? <br />Don't worry.Contact the organisers directly...</p>
          <span className="bk-seal bk-seal-end">M</span>
          <span className="bk-stamp">Case Closed</span>
        </div>
      )}
    </div>
  )
})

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

// The side index owns its highlight state, so turning pages never re-renders the book itself.
const Rail = memo(function Rail({ p, onJump }: { p: MotionValue<number>; onJump: (n: number) => void }) {
  const nearest = (v: number) => {
    let idx = 0
    stopsD.forEach((st, i) => { if (Math.abs(st - v) < Math.abs(stopsD[idx] - v)) idx = i })
    return idx
  }
  const [s, setS] = useState(() => nearest(p.get()))
  useMotionValueEvent(p, 'change', (v) => setS(nearest(v))) // React bails out when the value is unchanged
  return (
    <nav className="bk-rail" aria-label="Jump to a file">
      <ol>
        {faqs.map((_, i) => {
          const n = i + 1
          const on = n === 2 * s - 2 || n === 2 * s - 1
          return (
            <li key={n}>
              <button type="button" className={on ? 'is-on' : undefined} aria-current={on ? 'true' : undefined} onClick={() => onJump(n)}>
                File {pad(n)}
              </button>
            </li>
          )
        })}
      </ol>
    </nav>
  )
})

/* ---------- animation helpers ---------- */
const easeOutCubic = (k: number) => 1 - Math.pow(1 - k, 3)
const easeInOutSine = (k: number) => -(Math.cos(Math.PI * k) - 1) / 2
const INSTANT = 'instant' as ScrollBehavior // beats any global `scroll-behavior: smooth` on <html>

// Settle: how long after scrolling stops before a half-open book finishes opening / turning (ms)
const SETTLE_IDLE_MS = 110
// If you have moved past this fraction of a turn in the direction you were scrolling, it completes.
const SETTLE_FORWARD_AT = 0.12 // scrolling down: committed after 12 % of the turn
const SETTLE_BACK_AT = 0.88 // scrolling up: committed after 12 % of the turn back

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
  const unit = wide ? SEG : SEGM
  // always-fresh copy for the event listeners below
  const live = useRef({ stops, unit, reduce })
  live.current = { stops, unit, reduce }

  const nearestStop = useCallback(
    (v: number) => {
      const st = live.current.stops
      let idx = 0
      st.forEach((s, i) => { if (Math.abs(s - v) < Math.abs(st[idx] - v)) idx = i })
      return idx
    },
    [],
  )

  // ── Page-turn engine ──────────────────────────────────────────────────
  // The leaves are driven by scroll progress, so animating the scroll position IS the page-turn
  // animation: jumping 8 files ahead flips the leaves one after another.
  const anim = useRef<{ raf: number; idx: number | null }>({ raf: 0, idx: null })
  const dirRef = useRef<1 | -1>(1) // last scroll direction

  const stopAnim = useCallback(() => {
    cancelAnimationFrame(anim.current.raf)
    anim.current.idx = null
  }, [])

  const goToIdx = useCallback(
    (idx: number) => {
      const el = ref.current
      if (!el) return
      const { stops: st, unit: u, reduce: rm } = live.current
      const i = Math.min(Math.max(idx, 0), st.length - 1)
      const top = el.getBoundingClientRect().top + window.scrollY
      const target = top + st[i] * (el.offsetHeight - window.innerHeight)

      cancelAnimationFrame(anim.current.raf)
      if (rm) {
        window.scrollTo({ top: target, behavior: INSTANT })
        anim.current.idx = null
        return
      }
      anim.current.idx = i

      const from = window.scrollY
      // how many "page turns" are we travelling? (the cover counts as several)
      const turns = Math.abs(st[i] - p.get()) / u
      // 1 turn ≈ 560 ms (like before); every extra turn adds 240 ms, capped so big jumps stay snappy.
      const ms = turns < 1 ? 300 + 260 * turns : Math.min(560 + 240 * (turns - 1), 2600)
      const ease = turns > 1.6 ? easeInOutSine : easeOutCubic
      const t0 = performance.now()
      const tick = (now: number) => {
        const k = Math.min((now - t0) / ms, 1)
        window.scrollTo({ top: from + (target - from) * ease(k), behavior: INSTANT })
        if (k < 1) anim.current.raf = requestAnimationFrame(tick)
        else anim.current.idx = null
      }
      anim.current.raf = requestAnimationFrame(tick)
    },
    [p],
  )

  // Finish a half-done turn: if the book was left half-open (or a page half-turned), it
  // smoothly completes in the direction you were scrolling.
  const settle = useCallback(() => {
    if (anim.current.idx !== null) return
    const st = live.current.stops
    const v = p.get()
    if (v <= 0.002 || v >= st[st.length - 1] - 0.002) return // outside the book
    let lo = 0
    while (lo < st.length - 2 && st[lo + 1] <= v) lo++
    const f = (v - st[lo]) / (st[lo + 1] - st[lo])
    if (f < 0.004 || f > 0.996) return // already resting on a spread
    const down = dirRef.current > 0
    const hi = lo + 1
    goToIdx(down ? (f > SETTLE_FORWARD_AT ? hi : lo) : (f < SETTLE_BACK_AT ? lo : hi))
  }, [p, goToIdx])

  useEffect(() => {
    let timer = 0
    let held = false // finger / scrollbar is down: wait until it is released
    let lastY = window.scrollY
    const arm = () => {
      window.clearTimeout(timer)
      timer = window.setTimeout(() => { if (!held) settle() }, SETTLE_IDLE_MS)
    }
    const onScroll = () => {
      const y = window.scrollY
      if (anim.current.idx === null) {
        if (y !== lastY) dirRef.current = y > lastY ? 1 : -1
        arm()
      }
      lastY = y
    }
    // tiny deltas are the tail of trackpad momentum: don't let them cancel the auto-finish
    const onWheel = (e: WheelEvent) => { if (Math.abs(e.deltaY) >= 10) stopAnim() }
    const onTouchStart = () => { held = true; stopAnim() }
    const onTouchEnd = () => { held = false; arm() }
    const onPointerDown = (e: PointerEvent) => {
      // a mouse press on the page scrollbar (right of the content box)
      if (e.pointerType === 'mouse' && e.clientX >= document.documentElement.clientWidth) { held = true; stopAnim() }
    }
    const onPointerUp = () => { if (held) { held = false; arm() } }

    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('wheel', onWheel, { passive: true })
    window.addEventListener('touchstart', onTouchStart, { passive: true })
    window.addEventListener('touchend', onTouchEnd, { passive: true })
    window.addEventListener('touchcancel', onTouchEnd, { passive: true })
    window.addEventListener('pointerdown', onPointerDown, { passive: true })
    window.addEventListener('pointerup', onPointerUp, { passive: true })
    return () => {
      window.clearTimeout(timer)
      cancelAnimationFrame(anim.current.raf)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('wheel', onWheel)
      window.removeEventListener('touchstart', onTouchStart)
      window.removeEventListener('touchend', onTouchEnd)
      window.removeEventListener('touchcancel', onTouchEnd)
      window.removeEventListener('pointerdown', onPointerDown)
      window.removeEventListener('pointerup', onPointerUp)
    }
  }, [settle, stopAnim])

  const step = (d: 1 | -1) => {
    // If a turn is already running, continue from its destination so fast taps stack up.
    const base = anim.current.idx ?? nearestStop(p.get())
    goToIdx(base + d)
  }
  const jumpToFile = useCallback((n: number) => goToIdx(stopForFile(n)), [goToIdx])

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
          <h2 className="bk-title">Frequently Asked Questions</h2>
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

        {/* clickable index: jumps straight to that file, flipping every page on the way */}
        <Rail p={p} onJump={jumpToFile} />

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
          <Leaf i={0} m={m} a={C0} b={C1} p={p} front={<Cover />} back={<Page e={INTRO} side="l" />} />
          {pairs.map(([f, b], j) => (
            <Leaf key={j} i={j + 1} m={m} a={C1 + j * SEG} b={C1 + (j + 1) * SEG} p={p} front={<Page e={f} side="r" />} back={<Page e={b} side="l" />} />
          ))}
          {/* End of FAQs is the front of the last leaf; turning it closes the book */}
          <Leaf i={L + 1} m={m} a={P1} b={P2} p={p} front={<Page e={END} side="r" />} back={<BackCover />} />
        </motion.div>

        <motion.p className="bk-hint" style={{ opacity: hintOpacity }}>Scroll down to open the file</motion.p>
      </div>
    </section>
  )
}