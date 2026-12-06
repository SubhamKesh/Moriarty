import type { CSSProperties } from "react";

// Deterministic particle field (no Math.random, so it is stable between renders).
const particles = Array.from({ length: 18 }, (_, i) => ({
  "--x": `${((i * 53 + 11) % 97) + 1}%`,
  "--s": `${0.16 + ((i * 7) % 5) * 0.07}rem`,
  "--d": `${15 + ((i * 5) % 11)}s`,
  "--delay": `-${((i * 3.7) % 16).toFixed(1)}s`,
  "--dx": `${(((i * 37) % 9) - 4) * 1.1}rem`,
})) as CSSProperties[];

const leftTrail = [[7, 24], [21, 40], [12, 66], [28, 82]];
const rightTrail = [[90, 16], [77, 35], [91, 58], [71, 78]];

const line = (pts: number[][]) => pts.map(([x, y]) => `${x},${y}`).join(" ");

/** Restrained crimson ink blot. Pure decoration. */
function Splash({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 140 140" className={`faq-splash ${className}`}>
      <path
        fill="currentColor"
        d="M62 12c14-7 30 3 37 17 6 12 22 14 24 31 2 18-14 24-24 34-8 9-6 26-22 30-16 4-24-10-36-14-16-5-34-4-38-22-4-17 12-26 18-38 5-11 6-30 22-34 7-2 12 0 19-4z"
      />
      <circle cx="124" cy="24" r="5" fill="currentColor" />
      <circle cx="132" cy="44" r="2.6" fill="currentColor" />
      <circle cx="14" cy="118" r="4" fill="currentColor" />
      <circle cx="30" cy="132" r="2.2" fill="currentColor" />
    </svg>
  );
}

/** Blood-noir backdrop. Sits behind everything and never intercepts input. `dim` fades it while the document is open. */
export default function FAQAtmosphere({ dim }: { dim: boolean }) {
  return (
    <div aria-hidden="true" data-dim={dim} className="faq-atmo">
      <div className="faq-atmo-wash" />
      <div className="faq-dust" />

      <Splash className="faq-splash--a" />
      <Splash className="faq-splash--b" />
      <Splash className="faq-splash--c" />

      <svg className="faq-trace" viewBox="0 0 100 100" preserveAspectRatio="none">
        <polyline points={line(leftTrail)} />
        <polyline points={line(rightTrail)} />
      </svg>
      {[...leftTrail, ...rightTrail].map(([x, y]) => (
        <span key={`${x}-${y}`} className="faq-pin" style={{ left: `${x}%`, top: `${y}%` }} />
      ))}

      {particles.map((style, i) => (
        <span key={i} className="faq-particle" style={style} />
      ))}
    </div>
  );
}
