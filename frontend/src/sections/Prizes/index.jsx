import { useCallback, useLayoutEffect, useRef, useState } from "react";
import "@fontsource/im-fell-english/400.css";
import "@fontsource/im-fell-english/400-italic.css";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useReducedMotion } from "motion/react";
import { useBootstrap } from "@/context/BootstrapContext";
import { site } from "@/data/site";
import Container from "@/components/ui/Container";
import SectionHeading from "@/components/ui/SectionHeading";
import Reveal from "@/components/ui/Reveal";
import { cn } from "@/lib/cn";
import Newspaper from "./Newspaper";
import { DESK_BACKGROUND } from "./paper";
import { Magnifier, PocketWatch } from "./art";

const FALLBACK_TAGLINES = [
  "Moriarty's grandest purse, for a deduction beyond reproach.",
  "A sharp mind and a near-flawless trail of evidence.",
  "A promising inquiry, and a name worth watching.",
];

// Date printed on the newspaper: the last day of the hackathon. Hardcoded on purpose, so it stays
// independent of site.startDate (the registration start, which other sections use). Edit it here to change it.
const NEWSPAPER_DATE = "2027-03-17T18:00:00+05:30";

function formatEditionDate(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));

export default function Prizes() {
  const reduce = useReducedMotion();
  const { prizes, siteSettings } = useBootstrap();
  const scrollerRef = useRef(null);
  const itemRefs = useRef([]);
  const [selectedId, setSelectedId] = useState(null);

  const mode =
    siteSettings?.prizeDisplayMode ||
    siteSettings?.prize_display_mode ||
    "SINGLE_SUMMARY";
  const summaryAmount =
    siteSettings?.prizeSummaryText ||
    siteSettings?.prize_summary_text ||
    "₹1 Lakh+";
  const summarySubtitle =
    siteSettings?.prizeSummarySubtitle ||
    "Total Prize Pool across Hardware & Software Tracks";

  const ranked = (prizes || [])
    .map((p, i) => {
      const n = parseInt(String(p.rank ?? p.id).replace(/\D/g, ""), 10);
      return { prize: p, key: Number.isFinite(n) ? n : i + 1 };
    })
    .sort((a, b) => a.key - b.key)
    .map((x, rank) => ({ prize: x.prize, rank }));

  const podium = ranked.length === 3 ? [ranked[1], ranked[0], ranked[2]] : ranked;
  const centre = Math.max(0, podium.findIndex((x) => x.rank === 0));
  const [active, setActive] = useState(centre);
  const last = Math.max(0, podium.length - 1);
  const dateLabel = formatEditionDate(NEWSPAPER_DATE);

  const go = useCallback(
    (pos, smooth = true) => {
      const s = scrollerRef.current;
      const el = itemRefs.current[pos];
      if (!s || !el) return;
      s.scrollTo({
        left: el.offsetLeft - (s.clientWidth - el.offsetWidth) / 2,
        behavior: smooth && !reduce ? "smooth" : "auto",
      });
    },
    [reduce]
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

  useLayoutEffect(() => {
    if (mode === "SPLIT_RANKED") go(centre, false);
  }, [go, centre, mode]);

  const ctrl =
    "grid size-10 place-items-center rounded-full border border-tape/40 bg-ink/60 text-tape transition-colors hover:border-tape disabled:pointer-events-none disabled:opacity-30";

  return (
    <section
      id="prizes"
      className="relative overflow-x-clip bg-board py-20 md:py-28"
      style={{
        backgroundImage: DESK_BACKGROUND,
        "--sepia": "color-mix(in oklab, var(--color-board) 62%, var(--color-paper))",
      }}
    >
      <PocketWatch className="pointer-events-none absolute right-[2%] top-24 hidden w-20 rotate-[14deg] text-tape opacity-25 xl:block" />
      <Magnifier className="pointer-events-none absolute bottom-16 left-[2%] hidden w-24 -rotate-[18deg] text-tape opacity-25 xl:block" />

      <Container>
        <SectionHeading
          eyebrow="The Bounty"
          title="Prize Pool"
          subtitle={
            mode === "SINGLE_SUMMARY"
              ? "Solve the case, claim the bounty."
              : "Ranked awards for the sharpest deductions."
          }
        />

        {mode === "SINGLE_SUMMARY" ? (
          <Reveal>
            <div className="mx-auto max-w-md py-4">
              <Newspaper
                rank={0}
                title="Total Prize Pool"
                amount={summaryAmount}
                tagline={summarySubtitle}
                dateLabel={dateLabel}
                featured
                selected={selectedId === "summary"}
                restRotate={-1}
                label={`Total Prize Pool: ${summaryAmount}`}
                onToggle={() =>
                  setSelectedId((cur) => (cur === "summary" ? null : "summary"))
                }
              />
            </div>
          </Reveal>
        ) : (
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
                  "snap-x snap-mandatory overflow-x-auto overscroll-x-contain px-[calc(50%-min(39vw,11rem))]",
                  "[scrollbar-width:none] [&::-webkit-scrollbar]:hidden",
                  "lg:snap-none lg:gap-8 lg:overflow-visible lg:px-0"
                )}
              >
                {podium.map(({ prize: p, rank }, pos) => {
                  const tagline =
                    p.tagline ??
                    FALLBACK_TAGLINES[Math.min(rank, FALLBACK_TAGLINES.length - 1)];
                  return (
                    <li
                      key={p.id}
                      ref={(el) => {
                        itemRefs.current[pos] = el;
                      }}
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
                      />
                    </li>
                  );
                })}
              </ul>

              {podium.length > 1 && (
                <div className="mt-2 flex items-center justify-center gap-4 lg:hidden">
                  <button
                    type="button"
                    className={ctrl}
                    aria-label="Previous prize"
                    disabled={active <= 0}
                    onClick={() => go(active - 1)}
                  >
                    <ChevronLeft className="size-5" />
                  </button>
                  <button
                    type="button"
                    className={ctrl}
                    aria-label="Next prize"
                    disabled={active >= last}
                    onClick={() => go(active + 1)}
                  >
                    <ChevronRight className="size-5" />
                  </button>
                </div>
              )}
            </div>
          </Reveal>
        )}
      </Container>
    </section>
  );
}