import { useEffect, useRef, useState } from 'react'
import { motion, useReducedMotion } from 'motion/react'
import { T, at } from './timeline'

/**
 * Glowing red binary rain on a canvas.
 *
 * Performance notes (this used to lag badly):
 *  - the glow is baked ONCE into tiny sprites; the old version ran ctx.shadowBlur on
 *    every single character every frame, which is extremely slow on most GPUs
 *  - fewer / shorter streams
 *  - ~30fps cap with time-based movement (same speed on any monitor refresh rate)
 *  - the loop pauses whenever the hero is scrolled out of view
 *  - the loop does not even start until it is about to fade in (T.rain), so nothing is drawn
 *    while the intro video and the MORIARTY letters play
 *
 * It stays invisible during the intro, then fades in with the silhouette.
 */

const REST_OPACITY = 0.42


type Sprite = { canvas: HTMLCanvasElement; pad: number; w: number; h: number }
type SpriteSet = { head: Sprite[]; tail: Sprite[] } // indexed by glyph: 0 -> '0', 1 -> '1'
type Stream = {
  x: number
  y: number
  speed: number
  length: number
  sizeIndex: number
  alpha: number
  glyphs: number[]
  tick: number
}

const SIZES = [13, 15, 17] // glyph size buckets, one sprite set each
const FRAME_MS = 1000 / 30 // draw ~30 times a second
const MAX_DPR = 1.25

function makeSprite(char: string, size: number, color: string, glow: string, blur: number, dpr: number): Sprite {
  const pad = Math.ceil(blur * 1.5)
  const w = Math.ceil(size * 0.8) + pad * 2
  const h = Math.ceil(size * 1.3) + pad * 2
  const canvas = document.createElement('canvas')
  canvas.width = Math.ceil(w * dpr)
  canvas.height = Math.ceil(h * dpr)
  const g = canvas.getContext('2d')!
  g.scale(dpr, dpr)
  g.font = `700 ${size}px monospace`
  g.textBaseline = 'top'
  g.fillStyle = color
  g.shadowColor = glow
  g.shadowBlur = blur
  g.fillText(char, pad, pad)
  return { canvas, pad, w, h }
}

function buildSprites(dpr: number): SpriteSet[] {
  return SIZES.map((size) => ({
    head: ['0', '1'].map((c) => makeSprite(c, size, 'rgb(255,165,165)', 'rgba(255,65,75,0.98)', 18, dpr)),
    tail: ['0', '1'].map((c) => makeSprite(c, size, 'rgb(205,30,42)', 'rgba(220,25,42,0.65)', 8, dpr)),
  }))
}

type Props = {
  /** True from the moment the hero timeline starts (t = 0). */
  active: boolean
}

export default function BinaryBackground({ active }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const reduce = useReducedMotion()
  const [started, setStarted] = useState(false)

  // Start drawing just before the fade-in.
  useEffect(() => {
    if (!active) return
    if (reduce) return setStarted(true)
    const id = window.setTimeout(() => setStarted(true), Math.max(0, T.rain - 0.2) * 1000)
    return () => window.clearTimeout(id)
  }, [active, reduce])

  useEffect(() => {
    if (!started) return
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return

    let frame = 0
    let last = 0
    let running = false
    let width = 0
    let height = 0
    let sprites: SpriteSet[] = []
    let streams: Stream[] = []

    const bit = () => (Math.random() > 0.5 ? 1 : 0)

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR)
      width = window.innerWidth
      height = window.innerHeight
      canvas.width = Math.floor(width * dpr)
      canvas.height = Math.floor(height * dpr)
      canvas.style.width = `${width}px`
      canvas.style.height = `${height}px`
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      sprites = buildSprites(dpr)
      const count = Math.max(24, Math.min(64, Math.floor(width / 28)))
      streams = Array.from({ length: count }, (_, index) => {
        const length = 8 + Math.floor(Math.random() * 14)
        return {
          x: (index / count) * width + Math.random() * 10,
          y: Math.random() * height,
          speed: 0.65 + Math.random() * 1.4, // px per 60fps-frame
          length,
          sizeIndex: Math.floor(Math.random() * SIZES.length),
          alpha: 0.45 + Math.random() * 0.55,
          glyphs: Array.from({ length }, bit),
          tick: 0,
        }
      })
      draw(0)
    }

    const draw = (step: number) => {
      ctx.clearRect(0, 0, width, height)
      ctx.globalCompositeOperation = 'lighter' // overlapping bits glow brighter
      for (const s of streams) {
        const set = sprites[s.sizeIndex]
        const lineH = SIZES[s.sizeIndex] * 1.15
        for (let i = 0; i < s.length; i += 1) {
          const y = s.y - i * lineH
          if (y < -20 || y > height + 20) continue
          const sprite = i === 0 ? set.head[s.glyphs[i]] : set.tail[s.glyphs[i]]
          ctx.globalAlpha = i === 0 ? Math.min(1, s.alpha + 0.35) : s.alpha * Math.pow(1 - i / s.length, 1.55)
          ctx.drawImage(sprite.canvas, s.x - sprite.pad, y - sprite.pad, sprite.w, sprite.h)
        }
        if (step > 0) {
          s.y += s.speed * step
          s.tick += 1
          // bits flip now and then, which gives the "data" flicker
          if (s.tick % 3 === 0) s.glyphs[Math.floor(Math.random() * s.length)] = bit()
          if (s.y - s.length * lineH > height + 30) {
            s.y = -Math.random() * 300
            s.speed = 0.65 + Math.random() * 1.4
          }
        }
      }
      ctx.globalAlpha = 1
      ctx.globalCompositeOperation = 'source-over'
    }

    const loop = (now: number) => {
      if (!running) return
      frame = window.requestAnimationFrame(loop)
      const dt = now - last
      if (dt < FRAME_MS - 1) return
      last = now
      draw(Math.min(dt, 100) / 16.667)
    }

    const start = () => {
      if (running || reduce) return
      running = true
      last = performance.now()
      frame = window.requestAnimationFrame(loop)
    }
    const stop = () => {
      running = false
      window.cancelAnimationFrame(frame)
    }

    let lastW = window.innerWidth
    const onResize = () => {
      // ignore tiny height-only changes (mobile address bar) so the rain doesn't reset
      if (window.innerWidth === lastW && Math.abs(window.innerHeight - height) < 150) return
      lastW = window.innerWidth
      resize()
    }

    resize()
    // pause the animation whenever the hero is off-screen
    const observer = new IntersectionObserver(([entry]) => (entry.isIntersecting ? start() : stop()))
    observer.observe(canvas)
    window.addEventListener('resize', onResize)
    return () => {
      stop()
      observer.disconnect()
      window.removeEventListener('resize', onResize)
    }
  }, [reduce, started])

  return (
    <motion.canvas
      ref={canvasRef}
      className="binary-canvas"
      aria-hidden="true"
      initial={{ opacity: reduce ? REST_OPACITY : 0 }}
      animate={{ opacity: active || reduce ? REST_OPACITY : 0 }}
      transition={{ delay: at(reduce, T.rain), duration: at(reduce, T.rainDur), ease: 'easeInOut' }}
    />
  )
}
