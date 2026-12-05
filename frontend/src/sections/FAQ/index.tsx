import { faqs } from "@/data/faqs";
import Container from "@/components/ui/Container";
import SectionHeading from "@/components/ui/SectionHeading";
import CaseFilePaper from "@/components/ui/CaseFilePaper";

// Owner: Person 3.
// TODO: restyle as case-file pages / folder tabs and add open-close animation.
// <details> keeps this keyboard accessible until then.
export default function FAQ() {
  return (
    <section id="faq" className="bg-board py-20 md:py-28">
      <Container>
        <SectionHeading title="FAQ" />
        <div className="mx-auto max-w-2xl space-y-4">
          {faqs.map((f) => (
            <CaseFilePaper key={f.id} className="p-0">
              <details className="group">
                <summary className="cursor-pointer list-none p-5 font-display text-lg">
                  {f.question}
                </summary>
                <p className="px-5 pb-5">{f.answer}</p>
              </details>
            </CaseFilePaper>
          ))}
        </div>
      </Container>
    </section>
  );
}
