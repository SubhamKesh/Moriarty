import { useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "motion/react";
import { FileDown, Code } from "lucide-react";
import { SocialPlatformIcon } from "@/components/ui/SocialIcons";
import Container from "@/components/ui/Container";
import Modal from "@/components/ui/Modal";
import { useBootstrap } from "@/context/BootstrapContext";

const YEAR = new Date().getFullYear();

const GCETTB_SOCIALS = [
  {
    platform: "facebook",
    label: "GCETTB on Facebook",
    href: "https://www.facebook.com/share/18qwJAe6EW",
  },
  {
    platform: "instagram",
    label: "GCETTB on Instagram",
    href: "https://www.instagram.com/gcett_b.centenary",
  },
  {
    platform: "youtube",
    label: "GCETTB on YouTube",
    href: "https://youtube.com/@gcettbofficial",
  },
  {
    platform: "linkedin",
    label: "GCETTB on LinkedIn",
    href: "https://www.linkedin.com/school/gcettberhampore",
  },
];

export default function Footer() {
  const { siteSettings } = useBootstrap();
  const [devOpen, setDevOpen] = useState(false);

  const brochureUrl = siteSettings?.brochurePdfUrl || siteSettings?.brochure_pdf_url || "";
  const sopUrl = siteSettings?.sopPdfUrl || siteSettings?.sop_pdf_url || "";
  const developers = siteSettings?.developers || [];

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
                FOLLOW GCETTB
              </p>
              <ul className="mt-3 flex items-center gap-3">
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
              <Link to="/faq" className="transition hover:text-chalk">FAQ</Link>
              <Link to="/#contact" className="transition hover:text-chalk">Contact</Link>
              <Link to="/notices" className="transition hover:text-chalk">Notices</Link>
              <Link to="/terms" className="transition hover:text-chalk">Terms &amp; Conditions</Link>
              <Link to="/how-to-reach" className="transition hover:text-chalk">How to Reach</Link>
              <Link to="/gallery" className="transition hover:text-chalk">Gallery</Link>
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

            <motion.button
              type="button"
              onClick={() => setDevOpen(true)}
              whileHover={{ scale: 1.04 }}
              whileTap={{ scale: 0.97 }}
              className="inline-flex items-center gap-2 rounded-sm border border-tape/35 bg-board px-3 py-1.5 font-display text-[11px] text-tape shadow-sm transition hover:border-tape"
            >
              <Code className="size-3.5" aria-hidden="true" />
              Meet the Developer
            </motion.button>
          </div>
        </div>

        <p className="mt-10 border-t border-chalk/10 pt-6 text-center text-xs text-muted">
          © {YEAR} {siteSettings?.name || "Moriarty Hackathon"}. All rights reserved.
        </p>
      </Container>

      <Modal open={devOpen} onClose={() => setDevOpen(false)} title="Meet the Developers">
        <div className="space-y-3">
          {developers.length === 0 ? (
            <p className="text-sm text-muted">Crafted by the Moriarty Web Engineering Team.</p>
          ) : (
            developers.map((dev, idx) => (
              <div
                key={dev.name || idx}
                className="flex items-center justify-between rounded-sm border border-chalk/10 bg-ink/70 px-4 py-3"
              >
                <div>
                  <p className="font-display text-sm text-chalk">{dev.name}</p>
                  {dev.role && <p className="text-xs text-muted">{dev.role}</p>}
                </div>
                {dev.link && (
                  <a
                    href={dev.link}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs text-tape hover:underline"
                  >
                    Profile
                  </a>
                )}
              </div>
            ))
          )}
        </div>
      </Modal>
    </footer>
  );
}
