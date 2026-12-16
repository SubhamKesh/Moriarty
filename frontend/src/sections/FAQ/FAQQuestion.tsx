import { motion, useReducedMotion } from "motion/react";
import type { Faq, FaqCategory } from "@/data/faqs";
import { pad2, pageVariants } from "./utils";

type Props = {
  item: Faq;
  category: FaqCategory;
  /** 1-based position inside the category. */
  position: number;
  categoryCount: number;
  /** 1 = moving forward, -1 = moving back. Drives the page-turn direction. */
  direction: 1 | -1;
};

const NOTES = ["noted.", "see attached.", "verified ✓", "cross-check", "filed."];

export default function FAQQuestion({ item, category, position, categoryCount, direction }: Props) {
  const reduce = useReducedMotion();

  return (
    <motion.div custom={direction} variants={pageVariants(reduce)} initial="enter" animate="center" exit="exit">
      <div className="faq-ink-soft flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 font-display text-[0.68rem] uppercase tracking-[0.2em] sm:text-xs">
        <p>
          Category: <span className="faq-red">{category.title}</span>
        </p>
        <p>
          File {pad2(position)} of {pad2(categoryCount)}
        </p>
      </div>

      <p className="faq-ink-soft mt-6 font-display text-xs uppercase tracking-[0.32em]">
        Question {pad2(item.number)}
      </p>
      <h3 className="faq-question faq-ink mt-3 font-display">{item.question}</h3>

      <div className="faq-divider" aria-hidden="true">
        <span />
        <i />
        <span />
      </div>

      <p className="faq-answer faq-ink font-sans">{item.answer}</p>

      <p aria-hidden="true" className="faq-hand mt-6 text-right">
        {NOTES[(item.number - 1) % NOTES.length]}
      </p>
    </motion.div>
  );
}
