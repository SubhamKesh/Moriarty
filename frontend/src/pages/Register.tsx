import { Link } from "react-router-dom";
import { site } from "@/data/site";
import Container from "@/components/ui/Container";
import CaseFilePaper from "@/components/ui/CaseFilePaper";

// Owner: Person 2.
// TODO: embed the registration form (Google Form / Devfolio / Unstop) or build the form here.
export default function Register() {
  return (
    <main className="min-h-screen bg-board py-16">
      <Container>
        <Link to="/" className="text-sm text-muted hover:text-chalk">
          Back to home
        </Link>
        <h1 className="mt-6 font-display text-4xl md:text-5xl">
          Register for {site.name}
        </h1>
        <CaseFilePaper tape className="mt-10 max-w-2xl">
          <p>TODO: registration form or embed goes here.</p>
        </CaseFilePaper>
      </Container>
    </main>
  );
}
