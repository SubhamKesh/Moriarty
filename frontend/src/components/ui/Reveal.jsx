import { motion, useReducedMotion } from "motion/react";
function Reveal({ children, delay = 0, y = 24, className }) {
  const reduce = useReducedMotion();
  return <motion.div
    className={className}
    initial={reduce ? false : { opacity: 0, y }}
    whileInView={{ opacity: 1, y: 0 }}
    viewport={{ once: true, amount: 0.25 }}
    transition={{ duration: 0.6, delay, ease: "easeOut" }}
  >
      {children}
    </motion.div>;
}
export {
  Reveal as default
};
