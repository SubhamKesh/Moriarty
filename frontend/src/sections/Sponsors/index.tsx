import { sponsors } from "@/data/sponsors";
import Container from "@/components/ui/Container";
import SectionHeading from "@/components/ui/SectionHeading";
import Marquee from "@/components/ui/Marquee";
import SponsorCard from "./SponsorCard";

// Owner: Person 2.
export default function Sponsors() {
  return (
    <section id="sponsors" className="bg-ink py-20 md:py-28">
      <Container>
        <SectionHeading title="Sponsors" />
      </Container>
      <Marquee>
        {sponsors.map((s) => (
          <SponsorCard key={s.id} sponsor={s} />
        ))}
      </Marquee>
    </section>
  );
}
