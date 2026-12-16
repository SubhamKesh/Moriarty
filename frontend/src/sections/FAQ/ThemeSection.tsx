import { useEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "motion/react";

export type MoriartyThemeItem = {
  id: string;
  title: string;
  subtitle?: string;
  description: string;
};

type Props = {
  themes?: MoriartyThemeItem[];
  eyebrow?: string;
  heading?: string;
  description?: string;
};

const DEFAULT_THEMES: MoriartyThemeItem[] = [
  {
    id: "cipher-intel",
    title: "Cipher & Deduction",
    subtitle: "THE LONDON DOSSIER",
    description:
      "Unravel encrypted dispatches, hidden ledgers, and forensic clues woven across shadowed Victorian districts.",
  },
  {
    id: "blood-noir-conspiracy",
    title: "Crimson Syndicate",
    subtitle: "UNDERWORLD NETWORK",
    description:
      "Navigate high-stakes alliances, secret societies, and calculated gambits where every move leaves a trail.",
  },
  {
    id: "industrial-steam",
    title: "Gaslight & Brass",
    subtitle: "MECHANICAL FORENSICS",
    description:
      "Inspect precision instruments, telegraph intercepts, and clockwork riddles engineered beneath foggy streets.",
  },
  {
    id: "psychological-duel",
    title: "Mind of Moriarty",
    subtitle: "STRATEGIC COUNTERPLAY",
    description:
      "Anticipate your adversary several steps ahead through observation, misdirection, and razor-sharp logic.",
  },
  {
    id: "midnight-archives",
    title: "The Midnight Vault",
    subtitle: "CLASSIFIED RECORDS",
    description:
      "Piece together sealed testimonies, archival maps, and witness accounts locked inside the department files.",
  },
  {
    id: "final-reckoning",
    title: "Final Reckoning",
    subtitle: "ENDGAME RESOLUTION",
    description:
      "Synthesize every clue into an airtight conclusion before the curtain falls on the investigation.",
  },
];

export default function ThemeSection({
  themes = DEFAULT_THEMES,
  eyebrow = "CASE ARCHIVE · CHAPTER I",
  heading = "Themes",
  description = "Each thread in the Moriarty archive pairs Victorian noir intrigue with methodical deduction—revealing new angles of the investigation as you scroll deeper into the record.",
}: Props) {
  const reduce = useReducedMotion();
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});
  const cardRefs = useRef<Record<string, HTMLElement | null>>({});

  useEffect(() => {
    if (reduce) {
      const all: Record<string, boolean> = {};
      for (const t of themes) all[t.id] = true;
      setRevealedIds(all);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        setRevealedIds((prev) => {
          let changed = false;
          const next = { ...prev };
          for (const entry of entries) {
            if (entry.isIntersecting) {
              const id = (entry.target as HTMLElement).dataset.themeId;
              if (id && !next[id]) {
                next[id] = true;
                changed = true;
              }
            }
          }
          return changed ? next : prev;
        });
      },
      {
        root: null,
        rootMargin: "0px 0px -8% 0px",
        threshold: 0.14,
      },
    );

    for (const t of themes) {
      const el = cardRefs.current[t.id];
      if (el) observer.observe(el);
    }

    return () => observer.disconnect();
  }, [themes, reduce]);

  return (
    <section
      id="themes"
      aria-labelledby="moriarty-theme-heading"
      className="moriarty-theme-section"
    >
      <div className="moriarty-theme-inner">
        <motion.header
          className="moriarty-theme-header"
          initial={reduce ? { opacity: 1 } : { opacity: 0.15, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.25 }}
          transition={{ duration: reduce ? 0 : 0.65, ease: [0.22, 1, 0.36, 1] }}
        >
          <p className="moriarty-theme-eyebrow">{eyebrow}</p>
          <h2 id="moriarty-theme-heading" className="moriarty-theme-title">
            {heading}
          </h2>
          <p className="moriarty-theme-desc">{description}</p>
        </motion.header>

        <div className="moriarty-theme-grid">
          {themes.map((item, idx) => {
            const isRevealed = Boolean(revealedIds[item.id]);
            const colStagger = (idx % 3) * 0.08;

            return (
              <motion.article
                key={item.id}
                ref={(el) => {
                  cardRefs.current[item.id] = el;
                }}
                data-theme-id={item.id}
                className="moriarty-theme-card"
                initial={reduce ? false : { opacity: 0.22, y: 24, scale: 0.985 }}
                animate={
                  reduce || isRevealed
                    ? { opacity: 1, y: 0, scale: 1 }
                    : { opacity: 0.22, y: 24, scale: 0.985 }
                }
                transition={{
                  duration: reduce ? 0 : 0.58,
                  delay: reduce ? 0 : colStagger,
                  ease: [0.22, 1, 0.36, 1],
                }}
              >
                <div>
                  <p className="moriarty-theme-card-index">
                    DOSSIER {String(idx + 1).padStart(2, "0")}
                  </p>
                  <h3 className="moriarty-theme-card-title">{item.title}</h3>
                  {item.subtitle && (
                    <p className="moriarty-theme-card-subtitle">{item.subtitle}</p>
                  )}
                </div>

                <p className="moriarty-theme-card-copy">{item.description}</p>
              </motion.article>
            );
          })}
        </div>
      </div>
    </section>
  );
}