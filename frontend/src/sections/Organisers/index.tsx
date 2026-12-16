import { organisers } from "@/data/organisers";
import Container from "@/components/ui/Container";
import OrganiserCard from "./OrganiserCard";

const CHAPTER = "IV"; // change to match your chapter order

export default function Organisers() {
  return (
    <section id="organisers" className="relative overflow-hidden bg-ink py-24 md:py-32">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(55%_45%_at_20%_25%,rgba(110,18,24,0.35),transparent_70%),radial-gradient(45%_40%_at_90%_90%,rgba(110,18,24,0.2),transparent_70%)]"
      />
      <Container>
        <div className="relative">
          <div className="flex items-center gap-4">
            <span aria-hidden className="h-px w-12 bg-[#8f1d22]" />
            <span className="font-display text-xs uppercase tracking-[0.3em] text-[#c8b183]">
              Case Archive · Chapter {CHAPTER}
            </span>
          </div>
          <h2 className="mt-5 font-serif text-[clamp(3rem,8vw,6.5rem)] leading-[0.95] tracking-tight text-[#ece3d6]">
            Organisers
          </h2>
          <p className="mt-6 max-w-2xl font-sans text-lg leading-relaxed text-[#ece3d6]/65">
            Meet the team behind the investigation: the people who planned,
            built and run this hackathon.
          </p>

          <ul className="mt-14 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {organisers.map((o, i) => (
              <li key={o.id}>
                <OrganiserCard organiser={o} index={i} />
              </li>
            ))}
          </ul>
        </div>
      </Container>
    </section>
  );
}
