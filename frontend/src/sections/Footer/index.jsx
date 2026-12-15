import { useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "motion/react";
import { Mail, FileDown, Code } from "lucide-react";
import { SocialPlatformIcon } from "@/components/ui/SocialIcons";
import Container from "@/components/ui/Container";
import Modal from "@/components/ui/Modal";
import { useBootstrap } from "@/context/BootstrapContext";

const YEAR = new Date().getFullYear();



export default function Footer() {
  const { siteSettings } = useBootstrap();
  const [devOpen, setDevOpen] = useState(false);

  const brochureUrl = siteSettings?.brochurePdfUrl || siteSettings?.brochure_pdf_url || "";
  const sopUrl = siteSettings?.sopPdfUrl || siteSettings?.sop_pdf_url || "";
  const socials = siteSettings?.socials || [];
  const developers = siteSettings?.developers || [];

  return (
    <footer className="relative border-t border-chalk/10 bg-ink py-14">
      <Container>
        <div className="flex flex-col items-center justify-between gap-8 md:flex-row md:items-start">
          <div className="text-center md:text-left">
            <p className="font-display text-xl text-chalk">
              {siteSettings?.name || "Moriarty 2K27"}
            </p>
            <p className="mt-1 text-sm text-muted">{siteSettings?.venue}</p>
            {siteSettings?.contactEmail && (
              <a
                href={`mailto:${siteSettings.contactEmail}`}
                className="mt-2 inline-flex items-center gap-1.5 text-sm text-muted hover:text-evidence-glow"
              >
                <Mail className="size-3.5" aria-hidden="true" />
                {siteSettings.contactEmail}
              </a>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-center gap-4 text-xs text-muted">
            <Link to="/faq" className="hover:text-chalk">FAQ</Link>
            <Link to="/notices" className="hover:text-chalk">Notices</Link>
            <Link to="/terms" className="hover:text-chalk">Terms & Conditions</Link>
            <Link to="/how-to-reach" className="hover:text-chalk">How to Reach</Link>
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

          <div className="flex flex-col items-center gap-4 md:items-end">
            <ul className="flex items-center gap-3">
              {socials.map((s, idx) => (
                <li key={s.label || s.platform || idx}>
                  <a
                    href={s.href || s.url || "#"}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={s.label || s.platform || "Social link"}
                    className="grid size-9 place-items-center rounded-sm border border-chalk/15 text-muted transition hover:border-tape hover:text-tape"
                  >
                    <SocialPlatformIcon platform={s.platform || s.label} />
                  </a>
                </li>
              ))}
            </ul>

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
