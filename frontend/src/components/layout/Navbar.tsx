import { useState } from "react";
import { Link } from "react-router-dom";
import { Menu, X } from "lucide-react";
import { site } from "@/data/site";
import { buttonClasses } from "@/components/ui/buttonStyles";

const links = [
  { href: "#about", label: "About" },
  { href: "#theme", label: "Theme" },
  { href: "#timeline", label: "Timeline" },
  { href: "#prizes", label: "Prizes" },
  { href: "#sponsors", label: "Sponsors" },
  { href: "#faq", label: "FAQ" },
  { href: "#contact", label: "Contact" },
];

export default function Navbar() {
  const [open, setOpen] = useState(false);
  const register = site.registerUrl ? (
    <a
      href={site.registerUrl}
      target="_blank"
      rel="noopener noreferrer"
      className={buttonClasses("primary", "py-2")}
    >
      Register
    </a>
  ) : (
    <Link to="/register" className={buttonClasses("primary", "py-2")}>
      Register
    </Link>
  );

  return (
    <header className="fixed inset-x-0 top-0 z-50 border-b border-chalk/10 bg-ink/85 backdrop-blur">
      <nav className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5 md:px-8">
        <a href="#hero" className="font-display text-lg">
          {site.name}
        </a>

        <ul className="hidden items-center gap-6 text-sm text-muted lg:flex">
          {links.map((l) => (
            <li key={l.href}>
              <a href={l.href} className="transition hover:text-chalk">
                {l.label}
              </a>
            </li>
          ))}
        </ul>

        <div className="flex items-center gap-3">
          {register}
          <button
            type="button"
            className="lg:hidden"
            aria-label={open ? "Close menu" : "Open menu"}
            aria-expanded={open}
            onClick={() => setOpen((v) => !v)}
          >
            {open ? <X /> : <Menu />}
          </button>
        </div>
      </nav>

      {open && (
        <ul className="flex flex-col gap-1 border-t border-chalk/10 bg-ink px-5 py-3 lg:hidden">
          {links.map((l) => (
            <li key={l.href}>
              <a
                href={l.href}
                className="block py-2 text-muted hover:text-chalk"
                onClick={() => setOpen(false)}
              >
                {l.label}
              </a>
            </li>
          ))}
        </ul>
      )}
    </header>
  );
}
