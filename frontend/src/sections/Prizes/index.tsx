import { useCallback, useLayoutEffect, useRef, useState } from "react";
import type { CSSProperties, KeyboardEvent } from "react";
import "@fontsource/im-fell-english/400.css";
import "@fontsource/im-fell-english/400-italic.css";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useReducedMotion } from "motion/react";
import { prizes, type Prize } from "@/data/prizes";
import { site } from "@/data/site";
import Container from "@/components/ui/Container";
import SectionHeading from "@/components/ui/SectionHeading";
import Reveal from "@/components/ui/Reveal";
import { cn } from "@/lib/cn";
import Newspaper from "./Newspaper";
import { DESK_BACKGROUND } from "./paper";
import { Magnifier, PocketWatch } from "./art";

// Owner: Person 2.
// Titles, amounts and rotation come from data/prizes.ts. Rank is read from the id (p1 = winner),
// so the order of the array does not matter. With three prizes the winner sits in the centre.
// Optional `tagline?: string` can be added to the Prize type; until then these fallbacks are used.
const FALLBACK_TAGLINES = [
  "Moriarty's grandest purse, for a deduction beyond reproach.",
  "A sharp mind and a near-flawless trail of evidence.",
  "A promising inquiry, and a name worth watching.",
];

type PrizeWithTagline = Prize & { tagline?: string };

function formatEditionDate(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
}

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

type Ranked = { prize: PrizeWithTagline; rank: number };

// Prizes are static, so rank + podium order are worked out once.
const ranked: Ranked[] = prizes
  .map((p, i) => {
    const n = parseInt(p.id.replace(/\D/g, ""), 10);
    return { prize: p as PrizeWithTagline, key: Number.isFinite(n) ? n : i + 1 };
  })
  .sort((a, b) => a.key - b.key)
  .map((x, rank) => ({ prize: x.prize, rank }));

const PODIUM: Ranked[] = ranked.length === 3 ? [ranked[1], ranked[0], ranked[2]] : ranked;
const CENTRE = Math.max(0, PODIUM.findIndex((x) => x.rank === 0));

export default function Prizes() {
  const reduce = useReducedMotion();
  const scrollerRef = useRef<HTMLUListElement>(null);
  const itemRefs = useRef<(HTMLLIElement | null)[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const [active, setActive] = useState(CENTRE);
  const last = PODIUM.length - 1;

  const dateLabel = formatEditionDate(site.startDate);

  const go = useCallback(
    (pos: number, smooth = true) => {
      const s = scrollerRef.current;
      const el = itemRefs.current[pos];
      if (!s || !el) return;
      s.scrollTo({
        left: el.offsetLeft - (s.clientWidth - el.offsetWidth) / 2,
        behavior: smooth && !reduce ? "smooth" : "auto",
      });
    },
    [reduce],
  );

  const onScroll = useCallback(() => {
    const s = scrollerRef.current;
    if (!s) return;
    const mid = s.scrollLeft + s.clientWidth / 2;
    let best = 0;
    let bestDist = Infinity;
    itemRefs.current.forEach((el, i) => {
      if (!el) return;
      const d = Math.abs(el.offsetLeft + el.offsetWidth / 2 - mid);
      if (d < bestDist) {
        bestDist = d;
        best = i;
      }
    });
    setActive(best);
  }, []);

  // Start on the first prize when the carousel is swipeable (below lg).
  useLayoutEffect(() => {
    go(CENTRE, false);
  }, [go]);

  const focusItem = (pos: number) =>
    itemRefs.current[pos]?.querySelector<HTMLElement>('[role="button"]')?.focus({ preventScroll: true });

  const onItemKey = (e: KeyboardEvent<HTMLDivElement>, pos: number, id: string) => {
    const move = (to: number) => {
      e.preventDefault();
      const next = clamp(to, 0, last);
      focusItem(next);
      go(next);
    };
    switch (e.key) {
      case "ArrowRight":
        return move(pos + 1);
      case "ArrowLeft":
        return move(pos - 1);
      case "Home":
        return move(0);
      case "End":
        return move(last);
      case "Enter":
      case " ":
        e.preventDefault();
        setSelectedId((cur) => (cur === id ? null : id));
    }
  };

  const ctrl =
    "grid size-10 place-items-center rounded-full border border-tape/40 bg-ink/60 text-tape transition-colors " +
    "hover:border-tape focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-tape " +
    "disabled:pointer-events-none disabled:opacity-30";

  return (
    <section
      id="prizes"
      className="relative overflow-x-clip bg-board py-20 md:py-28"
      style={
        {
          backgroundImage: DESK_BACKGROUND,
          "--sepia": "color-mix(in oklab, var(--color-board) 62%, var(--color-paper))",
        } as CSSProperties
      }
    >
      {/* desk props: subtle, wide screens only, never over the papers */}
      <PocketWatch className="pointer-events-none absolute right-[2%] top-24 hidden w-20 rotate-[14deg] text-tape opacity-25 xl:block" />
      <Magnifier className="pointer-events-none absolute bottom-16 left-[2%] hidden w-24 -rotate-[18deg] text-tape opacity-25 xl:block" />

      <Container>
        <SectionHeading title="Prizes" />

        <Reveal>
          <div
            role="region"
            aria-roledescription="carousel"
            aria-label="Prizes"
            className="-mx-5 md:-mx-8 lg:mx-0"
          >
            <ul
              ref={scrollerRef}
              onScroll={onScroll}
              className={cn(
                "relative m-0 flex list-none items-center gap-6 py-10",
                // below lg: swipeable, snap-centred, first/last can reach the middle
                "snap-x snap-mandatory overflow-x-auto overscroll-x-contain px-[calc(50%-min(39vw,11rem))]",
                "[scrollbar-width:none] [&::-webkit-scrollbar]:hidden",
                // lg+: all three visible, no scrolling
                "lg:snap-none lg:gap-8 lg:overflow-visible lg:px-0",
              )}
            >
              {PODIUM.map(({ prize: p, rank }, pos) => {
                const tagline = p.tagline ?? FALLBACK_TAGLINES[Math.min(rank, FALLBACK_TAGLINES.length - 1)];
                return (
                  <li
                    key={p.id}
                    ref={(el) => {
                      itemRefs.current[pos] = el;
                    }}
                    role="group"
                    aria-roledescription="slide"
                    aria-label={`${pos + 1} of ${PODIUM.length}`}
                    className="w-[min(78vw,22rem)] shrink-0 snap-center lg:w-0 lg:max-w-[24rem] lg:min-w-0 lg:flex-1"
                  >
                    <Newspaper
                      rank={rank}
                      title={p.title}
                      amount={p.amount}
                      tagline={tagline}
                      dateLabel={dateLabel}
                      featured={rank === 0}
                      selected={selectedId === p.id}
                      restRotate={clamp(p.rotate ?? 0, -2.5, 2.5)}
                      label={`${p.title}: ${p.amount}. ${tagline}`}
                      onToggle={() => {
                        setSelectedId((cur) => (cur === p.id ? null : p.id));
                        go(pos);
                      }}
                      onKeyDown={(e) => onItemKey(e, pos, p.id)}
                    />
                  </li>
                );
              })}
            </ul>

            {/* arrows + pagination: only needed while swiping (below lg) */}
            {PODIUM.length > 1 && (
              <div className="mt-2 flex items-center justify-center gap-4 lg:hidden">
                <button
                  type="button"
                  className={ctrl}
                  aria-label="Previous prize"
                  disabled={active <= 0}
                  onClick={() => go(active - 1)}
                >
                  <ChevronLeft className="size-5" aria-hidden="true" />
                </button>
                <div className="flex items-center">
                  {PODIUM.map(({ prize: p }, pos) => (
                    <button
                      key={p.id}
                      type="button"
                      aria-label={`Show ${p.title}`}
                      aria-current={active === pos}
                      onClick={() => go(pos)}
                      className="grid size-6 place-items-center focus-visible:outline-2 focus-visible:outline-tape"
                    >
                      <span
                        className={cn(
                          "block size-2.5 rounded-full bg-tape transition-[transform,opacity] duration-250 motion-reduce:transition-none",
                          active === pos ? "scale-125 opacity-100" : "opacity-35",
                        )}
                      />
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  className={ctrl}
                  aria-label="Next prize"
                  disabled={active >= last}
                  onClick={() => go(active + 1)}
                >
                  <ChevronRight className="size-5" aria-hidden="true" />
                </button>
              </div>
            )}
          </div>
        </Reveal>
      </Container>
    </section>
  );
}
