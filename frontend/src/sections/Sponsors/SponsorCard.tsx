import type { CSSProperties } from "react";
import type { Sponsor } from "@/data/sponsors";

// `tier` is optional so this works with the current Sponsor type too.
export type SponsorWithTier = Sponsor & { tier?: string };

type SponsorCardProps = {
  sponsor: SponsorWithTier;
  /** Shown in the footer strip, e.g. "EXHIBIT 03". Omit to hide. */
  exhibit?: number;
  /** "md" = default, "lg" = headline sponsors. */
  size?: "md" | "lg";
  /** Slight tilt (deg) for the pinned-to-the-board feel. */
  tilt?: number;
};

const SIZE = {
  md: "h-40 w-64",
  lg: "h-48 w-80",
} as const;

/**
 * Reusable sponsor card styled like the FAQ case folder:
 * maroon dossier, gold corner tabs, thin gold inset border, red pin.
 * Works on its own or inside <SponsorMarquee />.
 *
 * Fonts: font-display (typewriter) for labels, font-serif for names.
 * If your serif heading font has another class, swap `font-serif` below.
 */
export default function SponsorCard({
  sponsor,
  exhibit,
  size = "md",
  tilt = 0,
}: SponsorCardProps) {
  const footer = [
    exhibit !== undefined ? `Exhibit ${String(exhibit).padStart(2, "0")}` : null,
    sponsor.tier ?? null,
  ]
    .filter(Boolean)
    .join(" · ");

  const card = (
    <div
      className="group relative transition-transform duration-300 ease-out [rotate:var(--tilt)] hover:-translate-y-2 hover:[rotate:0deg]"
      style={{ "--tilt": `${tilt}deg` } as CSSProperties}
    >
      {/* red pin (the thread in <SponsorMarquee thread /> passes through it) */}
      <span
        aria-hidden
        className="absolute -top-1.5 left-1/2 z-20 h-3 w-3 -translate-x-1/2 rounded-full bg-[radial-gradient(circle_at_35%_30%,#ff7a7a,#b3121b_60%,#6e0b10)] shadow-[0_2px_4px_rgba(0,0,0,0.6)]"
      />

      <div
        className={`${SIZE[size]} relative flex flex-col items-center justify-center overflow-hidden bg-[linear-gradient(160deg,#5a1219_0%,#34090e_55%,#220609_100%)] px-6 shadow-[0_18px_40px_-12px_rgba(0,0,0,0.85)] ring-1 ring-[#c8b183]/20 transition-shadow duration-300 group-hover:shadow-[0_26px_50px_-12px_rgba(120,15,25,0.7)] group-hover:ring-[#c8b183]/50`}
      >
        {/* gold corner tabs */}
        <span
          aria-hidden
          className="absolute left-0 top-0 h-5 w-5 bg-[#c8b183] opacity-90 [clip-path:polygon(0_0,100%_0,0_100%)]"
        />
        <span
          aria-hidden
          className="absolute right-0 top-0 h-5 w-5 bg-[#c8b183] opacity-90 [clip-path:polygon(0_0,100%_0,100%_100%)]"
        />
        {/* thin gold inset frame */}
        <span
          aria-hidden
          className="pointer-events-none absolute inset-2 border border-[#c8b183]/25"
        />

        {sponsor.logo ? (
          <span className="rounded-sm bg-[#ece3d6] px-4 py-2.5 shadow-inner">
            <img
              src={sponsor.logo}
              alt={sponsor.name}
              className={`${size === "lg" ? "max-h-14" : "max-h-10"} max-w-[10rem] object-contain grayscale transition duration-300 group-hover:grayscale-0`}
              loading="lazy"
              draggable={false}
            />
          </span>
        ) : (
          <span className="font-serif text-2xl leading-tight text-[#ece3d6] text-center">
            {sponsor.name}
          </span>
        )}

        {footer && (
          <span className="absolute bottom-3.5 left-0 right-0 text-center font-display text-[10px] uppercase tracking-[0.22em] text-[#c8b183]/80">
            {footer}
          </span>
        )}
      </div>
    </div>
  );

  return sponsor.url ? (
    <a
      href={sponsor.url}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`${sponsor.name} (opens in a new tab)`}
      className="block outline-none focus-visible:ring-2 focus-visible:ring-[#c8b183]"
    >
      {card}
    </a>
  ) : (
    card
  );
}
