import { sponsors } from "@/data/sponsors";
import Container from "@/components/ui/Container";
import SponsorCard from "./SponsorCard";
import SponsorMarquee from "./SponsorMarquee";

// Owner: Person 2.
// Matches the "Case Archive" chapters: eyebrow + serif heading + maroon glow,
// dossier-style cards on a red thread. Two rows scroll in opposite directions
// (single row if there are fewer than 6 sponsors).

const CHAPTER = "III"; // Themes = I, FAQ = II. Change if the order differs.
const TILTS = [-1.5, 1, -0.5, 1.5, -1, 0.5];

/** Faint chess-rook silhouette, same idea as the king/knight behind the FAQ. */
function RookSilhouette({ className = "" }: { className?: string }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 100 120"
      fill="currentColor"
      className={className}
    >
      <path d="M20 112h60v-10H20z M26 102h48l-4-10H30z M32 92h36V46H32z M24 46h52V34H24z M24 34V14h11v8h8v-8h14v8h8v-8h11v20z" />
    </svg>
  );
}

export default function Sponsors() {
  const split = sponsors.length >= 6;
  const rowA = split ? sponsors.filter((_, i) => i % 2 === 0) : sponsors;
  const rowB = split ? sponsors.filter((_, i) => i % 2 === 1) : [];

  const renderCard =
    (offset: number) => (s: (typeof sponsors)[number], i: number) => (
      <SponsorCard
        sponsor={s}
        exhibit={sponsors.indexOf(s) + 1}
        tilt={TILTS[(i + offset) % TILTS.length]}
      />
    );

  return (
    <section
      id="sponsors"
      className="relative overflow-hidden bg-ink py-24 md:py-32"
    >
      {/* maroon glow, like the Hackathon Themes background */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(55%_45%_at_78%_28%,rgba(110,18,24,0.38),transparent_70%),radial-gradient(45%_40%_at_8%_92%,rgba(110,18,24,0.2),transparent_70%)]"
      />
      <RookSilhouette className="pointer-events-none absolute -right-8 top-10 hidden h-[26rem] text-[#6e1218] opacity-[0.14] md:block" />

      <Container>
        <div className="relative">
          {/* eyebrow: red rule + typewriter label */}
          <div className="flex items-center gap-4">
            <span aria-hidden className="h-px w-12 bg-[#8f1d22]" />
            <span className="font-display text-xs uppercase tracking-[0.3em] text-[#c8b183]">
              Case Archive · Chapter {CHAPTER}
            </span>
          </div>

          <h2 className="mt-5 font-serif text-[clamp(3rem,8vw,6.5rem)] leading-[0.95] tracking-tight text-[#ece3d6]">
            Sponsors
          </h2>

          <p className="mt-6 max-w-2xl font-sans text-lg leading-relaxed text-[#ece3d6]/65">
            Great innovations are built through powerful collaborations. We are
            proud to partner with visionary organizations, industry leaders, and
            technology pioneers who support the next generation of innovators.
          </p>
        </div>
      </Container>

      <div className="relative mt-14 space-y-4">
        <SponsorMarquee
          items={rowA}
          getKey={(s) => s.id}
          render={renderCard(0)}
          direction="left"
          duration={45}
          thread
        />
        {rowB.length > 0 && (
          <SponsorMarquee
            items={rowB}
            getKey={(s) => s.id}
            render={renderCard(3)}
            direction="right"
            duration={55}
            thread
          />
        )}
      </div>
    </section>
  );
}
