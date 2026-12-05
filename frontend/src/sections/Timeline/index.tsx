import { timeline } from "@/data/timeline";
import Container from "@/components/ui/Container";
import SectionHeading from "@/components/ui/SectionHeading";
import CaseFilePaper from "@/components/ui/CaseFilePaper";
import Reveal from "@/components/ui/Reveal";

// Owner: Person 3.
// TODO: add the scroll-driven animation (e.g. a line that fills with useScroll).
export default function Timeline() {
  return (
    <section id="timeline" className="bg-board py-20 md:py-28">
      <Container>
        <SectionHeading title="Timeline" />
        <ol className="mx-auto max-w-2xl space-y-6">
          {timeline.map((item) => (
            <li key={item.id}>
              <Reveal>
                <CaseFilePaper>
                  <p className="text-sm text-evidence">{item.time}</p>
                  <h3 className="font-display text-xl">{item.title}</h3>
                  <p className="mt-1">{item.description}</p>
                </CaseFilePaper>
              </Reveal>
            </li>
          ))}
        </ol>
      </Container>
    </section>
  );
}
