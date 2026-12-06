import { useId } from "react";
import { cn } from "@/lib/cn";

/** Hidden SVG filters that give stamps and seals an uneven, worn-ink edge. Render once. */
export function FAQInkFilters() {
  return (
    <svg aria-hidden="true" focusable="false" width="0" height="0" className="absolute">
      <defs>
        <filter id="faq-ink-rough" x="-5%" y="-5%" width="110%" height="110%">
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="4" result="n" />
          <feDisplacementMap in="SourceGraphic" in2="n" scale="2" xChannelSelector="R" yChannelSelector="G" />
        </filter>
        <filter id="faq-ink-worn" x="-5%" y="-5%" width="110%" height="110%">
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="4" result="n" />
          <feDisplacementMap in="SourceGraphic" in2="n" scale="2" xChannelSelector="R" yChannelSelector="G" result="d" />
          <feTurbulence type="fractalNoise" baseFrequency="0.55" numOctaves="2" seed="9" result="g" />
          <feColorMatrix
            in="g"
            type="matrix"
            values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -2.4 2.0"
            result="holes"
          />
          <feComposite in="d" in2="holes" operator="in" />
        </filter>
      </defs>
    </svg>
  );
}

/** Circular MORIARTY intelligence seal. Colour comes from `currentColor`. */
export function FAQSeal({ className }: { className?: string }) {
  const uid = useId().replace(/:/g, "");
  const arc = `faq-seal-arc-${uid}`;
  return (
    <svg viewBox="0 0 200 200" className={className} role="img" aria-label="Moriarty Intelligence Department seal">
      <defs>
        <path id={arc} d="M28,100 a72,72 0 1,1 144,0 a72,72 0 1,1 -144,0" />
      </defs>
      <g fill="none" stroke="currentColor">
        <circle cx="100" cy="100" r="94" strokeWidth="4" />
        <circle cx="100" cy="100" r="86" strokeWidth="1.2" />
        <circle cx="100" cy="100" r="50" strokeWidth="1.5" />
        <circle cx="100" cy="100" r="46" strokeWidth="0.8" strokeDasharray="2 3" />
      </g>
      <text
        fill="currentColor"
        fontFamily="'Special Elite', 'Courier New', monospace"
        fontSize="12.5"
        textLength="446"
        lengthAdjust="spacing"
      >
        <textPath href={`#${arc}`}>MORIARTY INTELLIGENCE DEPARTMENT • ESTD. 2K27 •</textPath>
      </text>
      {/* chess king */}
      <g fill="currentColor">
        <rect x="97" y="62" width="6" height="18" />
        <rect x="92" y="67" width="16" height="5" />
        <path d="M86 102 Q86 84 100 80 Q114 84 114 102 Z" />
        <path d="M90 102 L110 102 L115 124 L85 124 Z" />
        <rect x="79" y="124" width="42" height="6" rx="2" />
        <rect x="75" y="130" width="50" height="6" rx="2" />
      </g>
    </svg>
  );
}

/** Metallic paperclip. */
export function FAQPaperclip({ className }: { className?: string }) {
  const uid = useId().replace(/:/g, "");
  const grad = `faq-clip-${uid}`;
  const d = "M28 36 V84 a12 12 0 0 1 -24 0 V22 a16 16 0 0 1 32 0 V80 a8 8 0 0 1 -16 0 V34";
  return (
    <svg viewBox="0 0 40 100" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={grad} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f4f4f4" />
          <stop offset="0.35" stopColor="#9b9b9b" />
          <stop offset="0.6" stopColor="#ececec" />
          <stop offset="1" stopColor="#6c6c6c" />
        </linearGradient>
      </defs>
      <path d={d} fill="none" stroke={`url(#${grad})`} strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />
      <path
        d={d}
        fill="none"
        stroke="#fff"
        strokeOpacity="0.6"
        strokeWidth="1"
        strokeLinecap="round"
        transform="translate(-0.7 -0.7)"
      />
    </svg>
  );
}

/** Red ink classification stamp. */
export function FAQStamp({
  className,
  lines = ["CLASSIFIED —", "INFORMATION ACCESS"],
}: {
  className?: string;
  lines?: readonly [string, string];
}) {
  return (
    <span className={cn("faq-stamp", className)}>
      <span>{lines[0]}</span>
      <span>{lines[1]}</span>
    </span>
  );
}
