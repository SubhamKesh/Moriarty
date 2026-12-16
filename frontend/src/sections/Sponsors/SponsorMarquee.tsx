import type { CSSProperties, ReactNode } from "react";

type SponsorMarqueeProps<T> = {
  items: T[];
  render: (item: T, index: number) => ReactNode;
  getKey: (item: T) => string | number;
  /** Scroll direction. "left" = content moves left. */
  direction?: "left" | "right";
  /** Seconds for one full loop. Higher = slower. */
  duration?: number;
  /** Pause the scroll while hovering / focusing a card. */
  pauseOnHover?: boolean;
  /** Min cards per loop half so short lists still fill wide screens. */
  minItems?: number;
  /** Draw a red evidence-board thread behind the cards (pairs with the card pin). */
  thread?: boolean;
  className?: string;
};

/**
 * Generic, reusable infinite marquee. Knows nothing about sponsors:
 * pass any list + a render function.
 * Seamless loop = two identical halves translated by -50%.
 * Spacing uses padding (not gap) so the -50% maths stays exact.
 */
export default function SponsorMarquee<T>({
  items,
  render,
  getKey,
  direction = "left",
  duration = 40,
  pauseOnHover = true,
  minItems = 8,
  thread = false,
  className = "",
}: SponsorMarqueeProps<T>) {
  if (items.length === 0) return null;

  const repeats = Math.max(1, Math.ceil(minItems / items.length));
  const half = Array.from({ length: repeats }, () => items).flat();

  const renderHalf = (copy: 0 | 1) =>
    half.map((item, i) => (
      <li
        key={`${copy}-${getKey(item)}-${i}`}
        className="sp-marquee__item"
        // second copy is a visual duplicate only
        aria-hidden={copy === 1 ? true : undefined}
      >
        {render(item, i)}
      </li>
    ));

  return (
    <div
      className={`sp-marquee ${pauseOnHover ? "sp-marquee--pausable" : ""} ${className}`}
      style={
        {
          "--sp-duration": `${duration}s`,
          "--sp-dir": direction === "left" ? "normal" : "reverse",
        } as CSSProperties
      }
    >
      {thread && <span aria-hidden className="sp-marquee__thread" />}
      <ul className="sp-marquee__track">
        {renderHalf(0)}
        {renderHalf(1)}
      </ul>

      <style>{`
        .sp-marquee {
          position: relative;
          overflow: hidden;
          /* soft fade at both edges, like cards sliding out of the dossier */
          -webkit-mask-image: linear-gradient(90deg, transparent, #000 8%, #000 92%, transparent);
                  mask-image: linear-gradient(90deg, transparent, #000 8%, #000 92%, transparent);
        }
        .sp-marquee__thread {
          position: absolute;
          left: 0;
          right: 0;
          top: 0.75rem; /* = item top padding, so it meets the card pins */
          height: 1px;
          background: rgba(170, 30, 38, 0.85);
          box-shadow: 0 0 8px rgba(170, 30, 38, 0.55);
        }
        .sp-marquee__track {
          position: relative;
          display: flex;
          width: max-content;
          margin: 0;
          padding: 0;
          list-style: none;
          animation: sp-marquee-scroll var(--sp-duration, 40s) linear infinite;
          animation-direction: var(--sp-dir, normal);
          will-change: transform;
        }
        .sp-marquee__item {
          flex: none;
          padding: 0.75rem 0.75rem; /* room for card tilt + hover lift */
        }
        .sp-marquee--pausable:hover .sp-marquee__track,
        .sp-marquee--pausable:focus-within .sp-marquee__track {
          animation-play-state: paused;
        }
        @keyframes sp-marquee-scroll {
          from { transform: translateX(0); }
          to   { transform: translateX(-50%); }
        }
        @media (prefers-reduced-motion: reduce) {
          .sp-marquee { -webkit-mask-image: none; mask-image: none; overflow-x: auto; }
          .sp-marquee__track { animation: none; }
          .sp-marquee__item[aria-hidden="true"] { display: none; }
        }
      `}</style>
    </div>
  );
}
