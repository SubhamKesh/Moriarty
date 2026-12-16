import { Link } from "react-router-dom";
import { site } from "@/data/site";
import Container from "@/components/ui/Container";
import SectionHeading from "@/components/ui/SectionHeading";
import { buttonClasses } from "@/components/ui/buttonStyles";

// Owner: Person 2.
export default function Registration() {
  return (
    <section id="register" className="bg-board py-20 md:py-28">
      <Container className="text-center">
        <SectionHeading
          title="Join the investigation"
          subtitle="Registrations are open. Grab your spot."
        />
        {site.registerUrl ? (
          <a
            href={site.registerUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={buttonClasses("primary")}
          >
            Register now
          </a>
        ) : (
          <Link to="/register" className={buttonClasses("primary")}>
            Register now
          </Link>
        )}
      </Container>
    </section>
  );
}
