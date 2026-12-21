import { Link } from "react-router-dom";
import { motion, useReducedMotion } from "motion/react";
import { FileDown } from "lucide-react";
import { useBootstrap } from "@/context/BootstrapContext";
import { T, at } from "./timeline";

const visuallyHidden = {
  position: "absolute",
  width: 1,
  height: 1,
  margin: -1,
  padding: 0,
  overflow: "hidden",
  clip: "rect(0 0 0 0)",
  whiteSpace: "nowrap",
  border: 0,
};

export default function HeroActions() {
  const reduceMotion = useReducedMotion();
  const { siteSettings } = useBootstrap();
  const brochureUrl = siteSettings?.brochurePdfUrl || siteSettings?.brochure_pdf_url || "";
  const sopUrl = siteSettings?.sopPdfUrl || siteSettings?.sop_pdf_url || "";

  return (
    <motion.div
      className="hero-copy"
      initial={{ opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: at(reduceMotion, T.copy), duration: 0.75 }}
    >
      <h1 id="hero-heading" style={visuallyHidden}>
        {siteSettings?.name || "MORIARTY 2K27 — GCETTB Inter-College Software & Hardware Hackathon"}
      </h1>
      <div className="hero-buttons flex flex-wrap items-center justify-center gap-3">
        <Link className="button button-primary" to="/register">
          Enter the game <span aria-hidden="true">↗</span>
        </Link>
        <a className="button button-secondary" href="#about">
          Explore Moriarty
        </a>
        {brochureUrl && (
          <a
            className="button button-secondary inline-flex items-center gap-2"
            href={brochureUrl}
            target="_blank"
            rel="noopener noreferrer"
          >
            <FileDown className="size-4" aria-hidden="true" />
            Download Brochure (PDF)
          </a>
        )}
        {sopUrl && (
          <a
            className="button button-secondary inline-flex items-center gap-2"
            href={sopUrl}
            target="_blank"
            rel="noopener noreferrer"
          >
            <FileDown className="size-4" aria-hidden="true" />
            Download SOP (PDF)
          </a>
        )}
      </div>
    </motion.div>
  );
}
