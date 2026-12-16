import { motion, useReducedMotion } from "motion/react";
import { FAQSeal } from "./FAQDecor";
import { pageVariants } from "./utils";

type Props = {
  direction: 1 | -1;
  onClose: () => void;
};

/** Dedicated final page shown after Question 20. */
export default function FAQEnd({ direction, onClose }: Props) {
  const reduce = useReducedMotion();

  return (
    <motion.div
      custom={direction}
      variants={pageVariants(reduce)}
      initial="enter"
      animate="center"
      exit="exit"
      className="faq-end"
    >
      <motion.div
        className="faq-end-seal"
        initial={reduce ? false : { scale: 1.6, opacity: 0, rotate: -26 }}
        animate={{ scale: 1, opacity: 1, rotate: -9 }}
        transition={reduce ? { duration: 0 } : { delay: 0.35, type: "spring", stiffness: 240, damping: 17 }}
      >
        <FAQSeal className="faq-seal-ink h-full w-full" />
      </motion.div>

      <h3 className="faq-end-title faq-ink font-display">END OF DOCUMENT</h3>
      <p className="faq-end-sub faq-ink-soft font-display">ALL PARTICIPANT INFORMATION REVIEWED</p>

      <div className="faq-divider faq-end-divider" aria-hidden="true">
        <span />
        <i />
        <span />
      </div>

      <button type="button" className="faq-btn faq-btn--primary faq-btn--xl" onClick={onClose}>
        CLOSE CASE FILE
      </button>
      <p className="faq-end-label faq-ink-soft font-display">RETURN TO CASE ARCHIVE</p>
    </motion.div>
  );
}
