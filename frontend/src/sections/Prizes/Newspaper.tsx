import { useMemo } from "react";
import type { CSSProperties, KeyboardEvent } from "react";
import { cn } from "@/lib/cn";
import { PAPER_BACKGROUND, wornEdge } from "./paper";
import { TrophyIllustration, WaxSeal } from "./art";

// IM Fell English (already a project dependency) gives the Victorian print feel for the masthead
// and small text; bold headline + amount use a heavier system serif.
const FELL = '"IM Fell English",Georgia,"Times New Roman",serif';
const SERIF = '"Playfair Display","Bodoni MT",Didot,Georgia,"Times New Roman",serif';

const ROMAN = ["I", "II", "III", "IV", "V", "VI"];

type Props = {
  rank: number; // 0 = first prize
  title: string;
  amount: string;
  tagline: string;
  dateLabel: string;
  featured: boolean;
  selected: boolean;
  restRotate: number;
  label: string;
  onToggle: () => void;
  onKeyDown: (e: KeyboardEvent<HTMLDivElement>) => void;
};

function Rule({ heavy = false }: { heavy?: boolean }) {
  return (
    <div
      aria-hidden="true"
      style={{
        height: heavy ? "1.3cqw" : "0.9cqw",
        borderTop: `${heavy ? 0.55 : 0.35}cqw solid var(--sepia)`,
        borderBottom: "0.18cqw solid var(--sepia)",
      }}
    />
  );
}

export default function Newspaper({
  rank,
  title,
  amount,
  tagline,
  dateLabel,
  featured,
  selected,
  restRotate,
  label,
  onToggle,
  onKeyDown,
}: Props) {
  const clip = useMemo(() => wornEdge(rank + 1), [rank]);
  const amountSize = Math.max(9, Math.min(21, 118 / Math.max(amount.length, 1)));
  const edition = ROMAN[rank] ?? String(rank + 1);
  // long titles ("Second runner-up") shrink so the headline always fits on one line
  const headlineSize = Math.min(7.6, 76 / (Math.max(title.length, 1) * 0.85));

  return (
    <div
      role="button"
      tabIndex={0}
      aria-pressed={selected}
      aria-label={label}
      data-selected={selected}
      onClick={onToggle}
      onKeyDown={onKeyDown}
      style={{ "--rest-rot": `${restRotate}deg` } as CSSProperties}
      className={cn(
        "relative cursor-pointer select-none rounded-sm outline-none",
        // resting pose; the lift is a small translate + rotation correction + deeper shadow
        "[--lift:0px] [--rot:var(--rest-rot)] [--sel:1] [--s:1]",
        "[transform:translateY(var(--lift))_rotate(var(--rot))_scale(calc(var(--s)*var(--sel)))]",
        "[filter:drop-shadow(0_10px_8px_rgb(0_0_0/0.45))]",
        "transition-[transform,filter] duration-250 ease-out motion-reduce:transition-none",
        "data-[selected=true]:[--lift:-14px] data-[selected=true]:[--rot:0deg] data-[selected=true]:[--sel:1.025]",
        "data-[selected=true]:[filter:drop-shadow(0_24px_20px_rgb(0_0_0/0.6))]",
        "focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-tape",
        featured && "lg:[--s:1.07]",
      )}
    >
      <article
        className="relative aspect-[10/14] overflow-hidden bg-paper text-board [container-type:inline-size]"
        style={{ clipPath: clip, backgroundImage: PAPER_BACKGROUND }}
      >
        {/* double ornamental border */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute"
          style={{ inset: "2.4cqw", border: "0.9cqw double var(--sepia)" }}
        />

        <div
          className="absolute inset-0 flex flex-col justify-between"
          style={{ padding: "6.2cqw 7.4cqw 6.4cqw" }}
        >
          {/* masthead */}
          <header>
            <p
              className="text-center uppercase leading-none"
              style={{
                fontFamily: FELL,
                fontSize: "10.4cqw",
                letterSpacing: "0.05em",
                whiteSpace: "nowrap",
                WebkitTextStroke: "0.35cqw currentColor",
              }}
            >
              The Strand
            </p>
            <div style={{ marginTop: "1.8cqw" }}>
              <Rule heavy />
            </div>
            <div
              className="flex items-baseline justify-between uppercase"
              style={{ fontFamily: FELL, fontSize: "3.6cqw", letterSpacing: "0.08em", margin: "1.2cqw 0", color: "var(--sepia)" }}
            >
              <span>No. {edition}</span>
              {dateLabel && <span>{dateLabel}</span>}
            </div>
            <Rule />
            <p
              className="text-center uppercase"
              style={{ fontFamily: FELL, fontSize: "3.6cqw", letterSpacing: "0.28em", marginTop: "1.4cqw", color: "var(--sepia)" }}
            >
              Special Hackathon Edition
            </p>
          </header>

          {/* headline + illustration */}
          <div className="flex flex-col items-center">
            <h3
              className="text-center font-black uppercase leading-none"
              style={{ fontFamily: SERIF, fontSize: `${headlineSize}cqw`, letterSpacing: "0.08em", whiteSpace: "nowrap" }}
            >
              {title}
            </h3>
            <TrophyIllustration stars={Math.max(1, 3 - rank)} className="mt-[1cqw] w-[47cqw]" />
          </div>

          {/* prize amount: the dominant element after the masthead */}
          <div>
            <Rule heavy />
            <p
              className="text-center font-black leading-none"
              style={{
                fontFamily: SERIF,
                fontSize: `${amountSize}cqw`,
                whiteSpace: "nowrap",
                margin: "2cqw 0",
                textShadow: "0.3cqw 0.3cqw 0 var(--color-paper-dark)",
              }}
            >
              {amount}
            </p>
            <Rule heavy />
          </div>

          {/* supporting text + faux columns */}
          <footer>
            <p
              className="text-center italic"
              style={{ fontFamily: FELL, fontSize: "4.7cqw", lineHeight: 1.22, textWrap: "balance" }}
            >
              {tagline}
            </p>
            <div aria-hidden="true" className="flex" style={{ gap: "2.4cqw", marginTop: "2.2cqw" }}>
              {[0, 1, 2].map((c) => (
                <div
                  key={c}
                  className="flex-1"
                  style={{
                    height: "10cqw",
                    borderLeft: c ? "0.2cqw solid var(--sepia)" : undefined,
                    paddingLeft: c ? "2cqw" : undefined,
                    backgroundImage:
                      "repeating-linear-gradient(to bottom, color-mix(in oklab, var(--sepia) 45%, transparent) 0 0.55cqw, transparent 0.55cqw 1.7cqw)",
                    backgroundClip: "content-box",
                  }}
                />
              ))}
            </div>
          </footer>
        </div>

        {featured && (
          <WaxSeal className="absolute bottom-[5.5cqw] right-[5.5cqw] w-[15cqw] rotate-12 drop-shadow-[0_1px_1px_rgb(0_0_0/0.5)]" />
        )}
      </article>
    </div>
  );
}
