import { useSyncExternalStore } from "react";

/**
 * full   : desktop camera experience
 * mobile : portrait board with a simpler camera
 * static : reduced motion, a readable non-animated version
 */
export type TimelineMode = "full" | "mobile" | "static";

function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (notify) => {
      const mql = window.matchMedia(query);
      mql.addEventListener("change", notify);
      return () => mql.removeEventListener("change", notify);
    },
    () => window.matchMedia(query).matches,
    () => false,
  );
}

export function useTimelineMode(): TimelineMode {
  const reduceMotion = useMediaQuery("(prefers-reduced-motion: reduce)");
  const narrow = useMediaQuery("(max-width: 767px)");
  if (reduceMotion) return "static";
  return narrow ? "mobile" : "full";
}
