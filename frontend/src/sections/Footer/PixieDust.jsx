import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { motion, useReducedMotion } from "motion/react";

/**
 * Pixie-dust particle engine.
 *
 *   const { burst, trail, layer } = usePixieDust();
 *   ...render {layer} once somewhere in your component...
 *
 *   burst(x, y, opts)      -> puff of sparkles at viewport coords
 *   trail(from, to, opts)  -> a wavy ribbon of sparkles from one point to another
 *
 * Particles live in a fixed, click-through layer portaled to <body>, so they
 * can fly anywhere on screen without being clipped by the footer.
 * Does nothing when the user prefers reduced motion.
 */

const COLORS = ["#fffbe6", "#ffe9a8", "#f9d56e", "#e5a83b", "#ffffff"];
const STAR =
  "polygon(50% 0%, 60% 40%, 100% 50%, 60% 60%, 50% 100%, 40% 60%, 0% 50%, 40% 40%)";
const MAX_PARTICLES = 90;

let nextId = 0;
const rand = (min, max) => min + Math.random() * (max - min);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

function makeParticle(x, y, dx, dy, { delay = 0, duration } = {}) {
  return {
    id: ++nextId,
    x,
    y,
    dx,
    dy,
    size: rand(4, 11),
    color: pick(COLORS),
    star: Math.random() < 0.6,
    delay,
    duration: duration ?? rand(0.7, 1.3),
    rotate: rand(-200, 200),
  };
}

function Particle({ p, onDone }) {
  return (
    <motion.span
      style={{
        position: "absolute",
        left: p.x,
        top: p.y,
        width: p.size,
        height: p.size,
        marginLeft: -p.size / 2,
        marginTop: -p.size / 2,
        // glow lives on the wrapper so the star clip-path doesn't cut it off
        filter: `drop-shadow(0 0 4px ${p.color})`,
      }}
      initial={{ opacity: 0, scale: 0, x: 0, y: 0, rotate: 0 }}
      animate={{
        opacity: [0, 1, 0.9, 0],
        scale: [0, 1.15, 0.8, 0],
        x: p.dx,
        y: p.dy,
        rotate: p.rotate,
      }}
      transition={{ duration: p.duration, delay: p.delay, ease: "easeOut" }}
      onAnimationComplete={() => onDone(p.id)}
    >
      <span
        style={{
          display: "block",
          width: "100%",
          height: "100%",
          background: p.color,
          borderRadius: p.star ? 0 : "9999px",
          clipPath: p.star ? STAR : undefined,
        }}
      />
    </motion.span>
  );
}

export function usePixieDust() {
  const reduce = useReducedMotion();
  const [particles, setParticles] = useState([]);

  const remove = useCallback(
    (id) => setParticles((prev) => prev.filter((p) => p.id !== id)),
    []
  );

  const spawn = useCallback(
    (list) => {
      if (reduce) return;
      setParticles((prev) => [...prev, ...list].slice(-MAX_PARTICLES));
    },
    [reduce]
  );

  const burst = useCallback(
    (x, y, { count = 6, spread = 28, rise = 24 } = {}) => {
      const list = Array.from({ length: count }, () => {
        const angle = rand(0, Math.PI * 2);
        const dist = rand(spread * 0.3, spread);
        return makeParticle(
          x + Math.cos(angle) * dist * 0.3,
          y + Math.sin(angle) * dist * 0.3,
          Math.cos(angle) * dist,
          Math.sin(angle) * dist - rand(0, rise),
          { delay: rand(0, 0.08) }
        );
      });
      spawn(list);
    },
    [spawn]
  );

  const trail = useCallback(
    (from, to, { count = 30, duration = 0.9 } = {}) => {
      const vx = to.x - from.x;
      const vy = to.y - from.y;
      const len = Math.hypot(vx, vy) || 1;
      const nx = -vy / len; // unit vector perpendicular to the path
      const ny = vx / len;

      const list = Array.from({ length: count }, (_, i) => {
        const t = i / (count - 1);
        const wobble = Math.sin(t * Math.PI * 2) * 18 + rand(-10, 10);
        return makeParticle(
          from.x + vx * t + nx * wobble,
          from.y + vy * t + ny * wobble,
          rand(-14, 14),
          rand(-24, 6),
          { delay: t * duration, duration: rand(0.5, 0.9) }
        );
      });
      spawn(list);
    },
    [spawn]
  );

  const layer =
    typeof document === "undefined"
      ? null
      : createPortal(
          <div
            aria-hidden="true"
            className="pointer-events-none fixed inset-0 z-[9999] overflow-hidden"
          >
            {particles.map((p) => (
              <Particle key={p.id} p={p} onDone={remove} />
            ))}
          </div>,
          document.body
        );

  return { burst, trail, layer };
}

/**
 * Keeps sparkling at random points over an element while it is hovered.
 *
 *   const hover = useHoverSparkles(burst, { count: 3 });
 *   <button ref={hover.ref} onPointerEnter={hover.start} onPointerLeave={hover.stop} />
 */
export function useHoverSparkles(burst, options = {}, interval = 110) {
  const ref = useRef(null);
  const timer = useRef(null);
  const opts = useRef(options);
  opts.current = options;

  const stop = useCallback(() => {
    if (timer.current) {
      clearInterval(timer.current);
      timer.current = null;
    }
  }, []);

  const tick = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    burst(r.left + Math.random() * r.width, r.top + Math.random() * r.height, opts.current);
  }, [burst]);

  const start = useCallback(() => {
    if (timer.current) return;
    tick();
    timer.current = setInterval(tick, interval);
  }, [tick, interval]);

  useEffect(() => stop, [stop]);

  return { ref, start, stop };
}
