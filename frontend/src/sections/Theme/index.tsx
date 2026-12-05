import Container from "@/components/ui/Container";
import SectionHeading from "@/components/ui/SectionHeading";
import CaseFilePaper from "@/components/ui/CaseFilePaper";
import Reveal from "@/components/ui/Reveal";

// Owner: Person 3.
export default function Theme() {
  return (
    <section id="theme" className="bg-ink py-20 md:py-28">
      <Container>
        <SectionHeading title="The theme" />
        <Reveal>
          <CaseFilePaper tape rotate={-1} className="mx-auto max-w-2xl">
            <p className="font-display text-xl">TODO: theme title</p>
            <p className="mt-3 leading-relaxed">
              TODO: explain the theme and what participants are expected to build around
              it.
            </p>
          </CaseFilePaper>
        </Reveal>
      </Container>
    </section>
  );
}
