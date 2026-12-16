import { useEffect, useRef, type KeyboardEvent } from "react";
import { motion, useReducedMotion, type Variants } from "motion/react";
import { FAQPaperclip, FAQSeal, FAQStamp } from "./FAQDecor";

type Props = {
  open: boolean;
  startOpen: boolean;
  interactive: boolean;
  onOpen: () => void;
};

const ease = [0.22, 1, 0.36, 1] as const;
const hinge = [0.65, 0, 0.35, 1] as const;

export default function FAQFolder({ open, startOpen, interactive, onOpen }: Props) {
  const reduce = useReducedMotion();
  const ref = useRef<HTMLDivElement>(null);
  const dur = (s: number) => (reduce ? 0 : s);

  useEffect(() => {
    if (startOpen) ref.current?.focus({ preventScroll: true });
  }, [startOpen]);

  // Bounded shift and scale so the opening animation stays comfortably inside the viewport
  const pushedIn = { scale: 1.08, x: "14%", y: "-1%", rotate: 0, opacity: 1 };

  const stage: Variants = {
    closed: {
      scale: 1,
      x: "0%",
      y: "0%",
      rotate: -0.6,
      opacity: 1,
      transition: { duration: dur(0.9), delay: dur(0.1), ease, opacity: { duration: dur(0.25), delay: 0 } },
    },
    open: { ...pushedIn, transition: { duration: dur(1.3), ease } },
    reopen: { ...pushedIn, opacity: 0 },
  };

  const coverOpen = { rotateY: -162 };
  const cover: Variants = {
    closed: { rotateY: 0, transition: { duration: dur(0.85), ease: hinge } },
    open: { ...coverOpen, transition: { duration: dur(1.05), delay: dur(0.2), ease: hinge } },
    reopen: coverOpen,
  };

  const glow: Variants = {
    closed: { opacity: 0.2, scale: 1, transition: { duration: dur(0.9) } },
    open: {
      opacity: [0.2, 0.95, 0.5],
      scale: [1, 1.18, 1.08],
      transition: { duration: dur(1.3), times: [0, 0.45, 1], ease: "easeOut" },
    },
    reopen: { opacity: 0.5, scale: 1.08 },
  };

  const shade: Variants = {
    closed: { opacity: 1, scaleX: 1, x: "0%", transition: { duration: dur(0.85) } },
    open: { opacity: 0.55, scaleX: 1.22, x: "-4%", transition: { duration: dur(1.05), delay: dur(0.2) } },
    reopen: { opacity: 0.55, scaleX: 1.22, x: "-4%" },
  };

  const handleKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (interactive && (e.key === "Enter" || e.key === " ")) {
      e.preventDefault();
      onOpen();
    }
  };

  return (
    <motion.div
      ref={ref}
      role="button"
      tabIndex={interactive ? 0 : -1}
      aria-label="Open the FAQ case file"
      aria-disabled={!interactive}
      onClick={interactive ? onOpen : undefined}
      onKeyDown={handleKey}
      className="faq-folder"
      variants={stage}
      initial={startOpen ? "reopen" : "closed"}
      animate={open ? "open" : "closed"}
      exit={{ opacity: 0, transition: { duration: dur(0.25) } }}
      whileHover={interactive && !reduce ? { y: -5, rotate: -1, transition: { duration: 0.22 } } : undefined}
      whileTap={interactive && !reduce ? { scale: 0.985 } : undefined}
    >
      <motion.div aria-hidden="true" className="faq-glow" variants={glow} />

      <div aria-hidden="true" className="faq-ambient">
        <span className="faq-aura" />
        <span className="faq-pulse" />
      </div>

      <motion.div aria-hidden="true" className="faq-shadow" variants={shade}>
        <span className="faq-shadow-in" />
      </motion.div>

      <div className="faq-float">
        <div className="faq-body">
          <div aria-hidden="true" className="faq-back faq-paper">
            <span className="faq-tab-print">FAQ-001</span>
          </div>

          <div aria-hidden="true" className="faq-edge faq-edge--2" />
          <div aria-hidden="true" className="faq-edge faq-edge--1" />

          <div aria-hidden="true" className="faq-sheet faq-sheet--1" />
          <div aria-hidden="true" className="faq-sheet faq-sheet--2" />
          <div aria-hidden="true" className="faq-sheet faq-sheet--top">
            <p className="faq-sheet-h">MORIARTY INTELLIGENCE DEPARTMENT</p>
            <p className="faq-sheet-t">FREQUENTLY ASKED QUESTIONS</p>
            <span className="faq-redact" style={{ width: "92%" }} />
            <span className="faq-redact" style={{ width: "78%" }} />
            <span className="faq-redact" style={{ width: "86%" }} />
            <span className="faq-redact" style={{ width: "54%" }} />
            <span className="faq-redact" style={{ width: "81%" }} />
          </div>

          <motion.div className="faq-cover" variants={cover}>
            <div className="faq-face faq-face-front">
              <div className="faq-cover-paper faq-paper">
                <span aria-hidden="true" className="faq-crease" />
                <div className="faq-cover-content">
                  <div className="faq-cover-top">
                    <p className="faq-label">MORIARTY INTELLIGENCE DEPARTMENT</p>
                  </div>

                  <div className="faq-cover-mid">
                    <span className="faq-title">FAQ</span>
                    <span className="faq-subtitle">FREQUENTLY ASKED QUESTIONS</span>
                    <span className="faq-hint">▸ TAP TO OPEN CASE FILE ◂</span>
                  </div>

                  <div className="faq-cover-foot">
                    <FAQSeal className="faq-seal-ink faq-seal" />
                    <FAQStamp lines={["CLASSIFIED DOCUMENT —", "FAQ-001"]} />
                  </div>
                </div>
              </div>
              <FAQPaperclip className="faq-clip" />
              <span aria-hidden="true" className="faq-fold" />
            </div>

            <div aria-hidden="true" className="faq-face faq-face-back">
              <div className="faq-cover-paper faq-cover-paper--inner faq-paper">
                <span className="faq-crease" />
              </div>
              <span className="faq-fold faq-fold--inner" />
            </div>
          </motion.div>
        </div>
      </div>
    </motion.div>
  );
}