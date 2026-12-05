import Container from "@/components/ui/Container";
import SectionHeading from "@/components/ui/SectionHeading";
import Reveal from "@/components/ui/Reveal";

// Owner: Person 3.
export default function About() {
  return (
    <section id="about" className="bg-board py-20 md:py-28">
      <Container>
        <SectionHeading title="About" />
        <Reveal>
          <p className="mx-auto max-w-2xl text-center text-lg leading-relaxed text-chalk/90">
            TODO: a short paragraph about the hackathon: who it is for, what happens, and
            why to join.
          </p>
        </Reveal>
      </Container>
    </section>
  );
}
