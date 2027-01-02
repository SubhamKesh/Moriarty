import { Link } from "react-router-dom";
import { FileDown } from "lucide-react";
import { SocialPlatformIcon } from "@/components/ui/SocialIcons";
import Container from "@/components/ui/Container";
import DeveloperShowcase from "./DeveloperShowcase";
import { LOCAL_DEVELOPERS } from "./developers";
import { useBootstrap } from "@/context/BootstrapContext";

const YEAR = new Date().getFullYear();

// Local developers always show first; developers added in the admin panel are
// appended. If an admin entry has the same name as a local one, the admin
// version replaces it (same position), so details can be corrected from the panel.
function mergeDevelopers(local, remote) {
  const key = (d) => String(d?.name || "").trim().toLowerCase();
  const remoteByName = new Map(remote.map((d) => [key(d), d]));
  const localKeys = new Set(local.map(key));
  const merged = local.map((d) => remoteByName.get(key(d)) ?? d);
  remote.forEach((d) => {
    if (!localKeys.has(key(d))) merged.push(d);
  });
  return merged;
}

const GCETTB_SOCIALS = [
  {
    platform: "linkedin",
    label: "GDG on Campus GCETTB on LinkedIn",
    href: "https://www.linkedin.com/company/google-developers-group-on-campus-gcettb/home/",
  },
  {
    platform: "youtube",
    label: "GDG on Campus GCETTB on YouTube",
    href: "https://www.youtube.com/@gdg.gcett.b",
  },
  {
    platform: "facebook",
    label: "GDG on Campus GCETTB on Facebook",
    href: "https://www.facebook.com/people/GDG-Gcettb/61596767766580/",
  },
  {
    platform: "instagram",
    label: "GDG on Campus GCETTB on Instagram",
    href: "https://www.instagram.com/gdg.gcett.b",
  },
  {
    platform: "x",
    label: "GDG on Campus GCETTB on X",
    href: "https://x.com/GDGGCETTB",
  },
  {
    platform: "gdg",
    label: "GDG on Campus GCETTB Community",
    href: "https://gdg.community.dev/gdg-on-campus-government-college-of-engineering-textile-technology-berhampore-india/",
  },
];

export default function Footer() {
  const { siteSettings } = useBootstrap();

  const brochureUrl = siteSettings?.brochurePdfUrl || siteSettings?.brochure_pdf_url || "";
  const sopUrl = siteSettings?.sopPdfUrl || siteSettings?.sop_pdf_url || "";
  const developers = mergeDevelopers(LOCAL_DEVELOPERS, siteSettings?.developers || []);

  return (
    <footer className="relative border-t border-chalk/10 bg-ink py-14">
      <Container>
        <div className="flex flex-col justify-between gap-10 md:flex-row md:items-start">
          {/* Left: GCETTB Centenary Identity & Social Handles */}
          <div className="max-w-md text-left">
            <div className="flex items-center gap-4">
              <img
                src="/assets/gcettb-logo.png"
                alt="GCETTB Emblem"
                className="size-14 shrink-0 rounded-full object-contain ring-1 ring-tape/40"
                loading="lazy"
              />
              <div>
                <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.2em] text-[#e5a83b]">
                  CENTENARY YEAR · 1927 — 2027
                </p>
                <p className="mt-1 font-display text-lg font-bold leading-snug text-chalk sm:text-xl">
                  Government College of Engineering &amp; Textile Technology, Berhampore
                </p>
              </div>
            </div>

            <p className="mt-5 text-sm leading-relaxed text-chalk/75">
              4, Cantonment Road, Barrack Square (East), Berhampore, Murshidabad – 742101, West Bengal, India.
            </p>

            <p className="mt-3 font-mono text-xs leading-relaxed text-muted">
              Affiliated to MAKAUT, Kolkata · AICTE Approved · NBA Accredited (Textile Technology)
            </p>

            <div className="mt-6">
              <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.2em] text-[#e5a83b]">
                FOLLOW GDG ON CAMPUS GCETTB
              </p>
              <ul className="mt-3 flex flex-wrap items-center gap-3">
                {GCETTB_SOCIALS.map((s) => (
                  <li key={s.platform}>
                    <a
                      href={s.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={s.label}
                      className="grid size-10 place-items-center rounded-full border border-chalk/20 text-chalk/75 transition hover:border-[#e5a83b] hover:text-[#e5a83b]"
                    >
                      <SocialPlatformIcon platform={s.platform} className="size-4" />
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Right: Quick Links, PDFs & Meet the Developer */}
          <div className="flex flex-col items-start gap-6 md:items-end">
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2.5 text-xs text-muted md:justify-end">
              <Link to="/gallery" className="transition hover:text-chalk">Gallery</Link>
              <Link to="/faq" className="transition hover:text-chalk">FAQ</Link>
              <Link to="/terms" className="transition hover:text-chalk">Terms &amp; Conditions</Link>
              <Link to="/notices" className="transition hover:text-chalk">Notices</Link>
              <Link to="/how-to-reach" className="transition hover:text-chalk">How to Reach</Link>
              <Link to="/#contact" className="transition hover:text-chalk">Contact</Link>
              {brochureUrl && (
                <a
                  href={brochureUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-tape hover:text-chalk"
                >
                  <FileDown className="size-3.5" aria-hidden="true" /> Brochure PDF
                </a>
              )}
              {sopUrl && (
                <a
                  href={sopUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-tape hover:text-chalk"
                >
                  <FileDown className="size-3.5" aria-hidden="true" /> SOP PDF
                </a>
              )}
            </div>

            <DeveloperShowcase developers={developers} />
          </div>
        </div>

        <p className="mt-10 border-t border-chalk/10 pt-6 text-center text-xs text-muted">
          © {YEAR} {siteSettings?.name || "Moriarty Hackathon"}. All rights reserved.
        </p>
      </Container>
    </footer>
  );
}