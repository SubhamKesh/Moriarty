import { site } from "@/data/site";
import Container from "@/components/ui/Container";

// Owner: Person 1.
const YEAR = new Date().getFullYear();

export default function Footer() {
  return (
    <footer id="contact" className="border-t border-chalk/10 bg-ink py-14">
      <Container className="flex flex-col items-center gap-4 text-center">
        <p className="font-display text-xl">{site.name}</p>
        <p className="text-muted">{site.venue}</p>
        <p>
          <a href={`mailto:${site.contact.email}`} className="hover:text-evidence-glow">
            {site.contact.email}
          </a>
          <span className="mx-2 text-muted">/</span>
          <a
            href={`tel:${site.contact.phone.replace(/\s/g, "")}`}
            className="hover:text-evidence-glow"
          >
            {site.contact.phone}
          </a>
        </p>
        <ul className="flex gap-5 text-muted">
          {site.socials.map((s) => (
            <li key={s.label}>
              <a
                href={s.href}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-chalk"
              >
                {s.label}
              </a>
            </li>
          ))}
        </ul>
        <p className="mt-4 text-xs text-muted">
          © {YEAR} {site.name}
        </p>
      </Container>
    </footer>
  );
}
