import { useId } from "react";

// Engraved-style line art. Everything uses currentColor so the parent controls ink colour.

function star(cx: number, cy: number, r: number) {
  const pts: string[] = [];
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 === 0 ? r : r * 0.45;
    const a = (-90 + i * 36) * (Math.PI / 180);
    pts.push(`${(cx + rad * Math.cos(a)).toFixed(2)},${(cy + rad * Math.sin(a)).toFixed(2)}`);
  }
  return pts.join(" ");
}

type TrophyProps = { stars: number; className?: string };

/** Laurel wreath, engraved trophy and a row of stars (more stars = higher prize). */
export function TrophyIllustration({ stars, className }: TrophyProps) {
  const hatch = `hatch-${useId().replace(/[^a-zA-Z0-9]/g, "")}`;

  const leaves = Array.from({ length: 8 }, (_, i) => {
    const t = 100 + i * (150 / 7);
    const a = (t * Math.PI) / 180;
    const x = 80 + 47 * Math.cos(a);
    const y = 68 + 47 * Math.sin(a);
    return (
      <ellipse
        key={i}
        cx={x}
        cy={y}
        rx={8.5}
        ry={3.3}
        transform={`rotate(${t + 72} ${x} ${y})`}
        fill={`url(#${hatch})`}
        stroke="currentColor"
        strokeWidth={0.8}
      />
    );
  });

  const a0 = (100 * Math.PI) / 180;
  const a1 = (250 * Math.PI) / 180;
  const arc = `M${80 + 47 * Math.cos(a0)} ${68 + 47 * Math.sin(a0)} A47 47 0 0 1 ${80 + 47 * Math.cos(a1)} ${68 + 47 * Math.sin(a1)}`;

  const branch = (
    <g>
      <path d={arc} fill="none" stroke="currentColor" strokeWidth={1} />
      {leaves}
    </g>
  );

  return (
    <svg viewBox="0 0 160 122" className={className} role="img" aria-hidden="true" focusable="false">
      <defs>
        <pattern id={hatch} width="3" height="3" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <line x1="0" y1="0" x2="0" y2="3" stroke="currentColor" strokeWidth="0.9" />
        </pattern>
      </defs>

      {/* wreath */}
      {branch}
      <g transform="translate(160 0) scale(-1 1)">{branch}</g>

      {/* stars */}
      {Array.from({ length: stars }, (_, i) => (
        <polygon
          key={i}
          points={star(80 + (i - (stars - 1) / 2) * 11, 8, 4.4)}
          fill="var(--color-tape)"
          stroke="currentColor"
          strokeWidth={0.6}
        />
      ))}

      {/* trophy */}
      <g transform="translate(37.5 14) scale(0.85)" strokeLinejoin="round" strokeLinecap="round">
        {/* handles */}
        <path d="M24 36 c-15 0 -17 21 3 27" fill="none" stroke="currentColor" strokeWidth={2.6} />
        <path d="M76 36 c15 0 17 21 -3 27" fill="none" stroke="currentColor" strokeWidth={2.6} />
        {/* bowl */}
        <path
          d="M24 30 h52 c0 28 -10 50 -26 54 c-16 -4 -26 -26 -26 -54z"
          fill={`url(#${hatch})`}
          stroke="currentColor"
          strokeWidth={2}
        />
        <path d="M33 40 c0 14 4 26 11 35" fill="none" stroke="var(--color-paper)" strokeWidth={2.2} opacity={0.85} />
        <ellipse cx="50" cy="30" rx="26" ry="4.5" fill="var(--color-paper)" stroke="currentColor" strokeWidth={2} />
        <polygon points={star(50, 54, 8)} fill="var(--color-paper)" stroke="currentColor" strokeWidth={1.2} />
        {/* stem + plinth */}
        <path d="M44 84 q2 8 -1 14 h14 q-3 -6 -1 -14" fill={`url(#${hatch})`} stroke="currentColor" strokeWidth={1.8} />
        <ellipse cx="50" cy="90" rx="9" ry="3" fill="var(--color-paper)" stroke="currentColor" strokeWidth={1.6} />
        <rect x="32" y="98" width="36" height="7" fill={`url(#${hatch})`} stroke="currentColor" strokeWidth={1.8} />
        <rect x="26" y="105" width="48" height="7" fill="var(--color-paper)" stroke="currentColor" strokeWidth={1.8} />
      </g>
    </svg>
  );
}

/** Red wax seal. Colour comes from the evidence token. */
export function WaxSeal({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 60 60" className={className} aria-hidden="true" focusable="false">
      <path
        d="M30 3 l5 4 6 -1 3 6 6 2 -1 6 5 5 -4 5 2 6 -6 3 -2 6 -6 0 -5 4 -5 -4 -6 0 -2 -6 -6 -3 2 -6 -4 -5 5 -5 -1 -6 6 -2 3 -6 6 1z"
        fill="var(--color-evidence)"
      />
      <circle cx="30" cy="31" r="14" fill="none" stroke="rgb(0 0 0 / 0.28)" strokeWidth="1.5" />
      <path d="M30 20 l3 8 8 .5 -6.5 5 2.5 8 -7 -4.5 -7 4.5 2.5 -8 -6.5 -5 8 -.5z" fill="rgb(0 0 0 / 0.22)" />
    </svg>
  );
}

/** Decorative desk props (outside the papers, wide screens only). */
export function Magnifier({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 120 120" className={className} aria-hidden="true" focusable="false" fill="none" stroke="currentColor">
      <circle cx="46" cy="46" r="34" strokeWidth="7" />
      <circle cx="46" cy="46" r="28" strokeWidth="1.2" opacity="0.6" />
      <path d="M32 34 a18 18 0 0 1 14 -8" strokeWidth="3" strokeLinecap="round" opacity="0.7" />
      <path d="M71 71 L108 108" strokeWidth="11" strokeLinecap="round" />
    </svg>
  );
}

export function PocketWatch({ className }: { className?: string }) {
  const ticks = Array.from({ length: 12 }, (_, i) => {
    const a = (i * 30 * Math.PI) / 180;
    return (
      <line
        key={i}
        x1={50 + 31 * Math.sin(a)}
        y1={62 - 31 * Math.cos(a)}
        x2={50 + 36 * Math.sin(a)}
        y2={62 - 36 * Math.cos(a)}
        strokeWidth={i % 3 === 0 ? 2.4 : 1.1}
      />
    );
  });
  return (
    <svg viewBox="0 0 100 120" className={className} aria-hidden="true" focusable="false" fill="none" stroke="currentColor">
      <circle cx="50" cy="12" r="8" strokeWidth="3" />
      <rect x="44" y="18" width="12" height="8" strokeWidth="2.5" />
      <circle cx="50" cy="62" r="42" strokeWidth="5" />
      <circle cx="50" cy="62" r="37" strokeWidth="1" />
      {ticks}
      <path d="M50 62 V38" strokeWidth="3" strokeLinecap="round" />
      <path d="M50 62 L66 70" strokeWidth="3" strokeLinecap="round" />
      <circle cx="50" cy="62" r="2.6" fill="currentColor" />
    </svg>
  );
}
