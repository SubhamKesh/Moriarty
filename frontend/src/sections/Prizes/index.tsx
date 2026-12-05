import { prizes } from "@/data/prizes";
import Container from "@/components/ui/Container";
import SectionHeading from "@/components/ui/SectionHeading";
import CaseFilePaper from "@/components/ui/CaseFilePaper";
import Pin from "@/components/ui/Pin";

// Owner: Person 2.
// TODO: replace this static grid with the crime board + thread animation.
// Plan: shared viewBox board on lg+, vertical layout below lg, pathLength draw, reduced-motion safe.
export default function Prizes() {
  return (
    <section id="prizes" className="bg-ink py-20 md:py-28">
      <Container>
        <SectionHeading title="Prizes" />
        <div className="grid gap-10 md:grid-cols-3">
          {prizes.map((p) => (
            <CaseFilePaper key={p.id} rotate={p.rotate} className="pt-8 text-center">
              <Pin className="absolute -top-2 left-1/2 -translate-x-1/2" />
              <h3 className="font-display text-xl">{p.title}</h3>
              <p className="mt-2 font-display text-3xl text-evidence">{p.amount}</p>
            </CaseFilePaper>
          ))}
        </div>
      </Container>
    </section>
  );
}
