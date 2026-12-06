export const pad2 = (n: number) => String(n).padStart(2, "0");

export const pageVariants = (reduce: boolean | null) => ({
  enter: (direction: 1 | -1) =>
    reduce
      ? { opacity: 0 }
      : {
          opacity: 0,
          rotateY: direction > 0 ? 14 : -14,
          x: direction > 0 ? 18 : -18,
          transformOrigin: direction > 0 ? "left center" : "right center",
        },
  center: {
    opacity: 1,
    rotateY: 0,
    x: 0,
    transition: {
      duration: reduce ? 0 : 0.34,
      ease: [0.22, 1, 0.36, 1] as const,
    },
  },
  exit: (direction: 1 | -1) =>
    reduce
      ? { opacity: 0, transition: { duration: 0 } }
      : {
          opacity: 0,
          rotateY: direction > 0 ? -14 : 14,
          x: direction > 0 ? -18 : 18,
          transformOrigin: direction > 0 ? "left center" : "right center",
          transition: {
            duration: 0.26,
            ease: [0.4, 0, 0.8, 0.6] as const,
          },
        },
});