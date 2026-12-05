import type { ReactNode } from "react";
import { motion, useReducedMotion } from "motion/react";

type Props = { children: ReactNode; delay?: number; y?: number; className?: string };

/** The one shared scroll-reveal. Plays once, respects reduced motion. */
export default function Reveal({ children, delay = 0, y = 24, className }: Props) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      className={className}
      initial={reduce ? false : { opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.25 }}
      transition={{ duration: 0.6, delay, ease: "easeOut" }}
    >
      {children}
    </motion.div>
  );
}
