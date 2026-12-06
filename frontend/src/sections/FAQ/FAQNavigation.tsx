import { ArrowLeft, ArrowRight } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { pad2 } from "./utils";

type Props = {
  /** 0-based current page. Equal to `total` on the final "end of document" page. */
  index: number;
  /** Number of questions (the final page comes after them). */
  total: number;
  /** 0-based indices where a new category begins (excluding the first). Drawn as ticks. */
  boundaries: number[];
  onPrev: () => void;
  onNext: () => void;
};

export default function FAQNavigation({ index, total, boundaries, onPrev, onNext }: Props) {
  const reduce = useReducedMotion();
  const isEnd = index >= total;
  const current = Math.min(index + 1, total);
  const lastQuestion = index === total - 1;

  return (
    <nav aria-label="Question navigation" className="mt-8 border-t border-dashed border-[color:var(--faq-type-soft)] pt-5">
      <div className="faq-ink flex items-baseline justify-between font-display text-xs uppercase tracking-[0.25em]">
        <p aria-hidden="true">{isEnd ? "End of file" : `Question ${pad2(current)} / ${pad2(total)}`}</p>
        <p className="faq-ink-soft hidden sm:block">{isEnd ? "Final page" : `Page ${pad2(current)}`}</p>
      </div>

      <div
        className="faq-progress mt-3"
        role="progressbar"
        aria-label="Question progress"
        aria-valuemin={1}
        aria-valuemax={total}
        aria-valuenow={current}
        aria-valuetext={isEnd ? "End of document" : `Question ${current} of ${total}`}
      >
        <motion.span
          className="faq-progress-fill"
          initial={false}
          animate={{ scaleX: isEnd ? 1 : current / total }}
          transition={{ duration: reduce ? 0 : 0.4, ease: "easeOut" }}
        />
        {boundaries.map((b) => (
          <i key={b} aria-hidden="true" className="faq-progress-tick" style={{ left: `${(b / total) * 100}%` }} />
        ))}
      </div>

      <div className="mt-5 flex items-stretch justify-between gap-3">
        <button type="button" className="faq-btn" onClick={onPrev} disabled={index === 0}>
          <ArrowLeft aria-hidden="true" size={16} />
          <span>
            Previous<span className="sr-only"> question</span>
          </span>
        </button>
        <button type="button" className="faq-btn faq-btn--primary" onClick={onNext} disabled={isEnd}>
          <span>{lastQuestion ? "Final page" : "Next question"}</span>
          <ArrowRight aria-hidden="true" size={16} />
        </button>
      </div>
    </nav>
  );
}
