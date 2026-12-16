import { useEffect, useRef } from "react";

/** Scales a fixed-size board to the width of its wrapper (reduced-motion view). DOM-only, no state. */
export function useStaticFit(boardWidth: number) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const hostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const wrap = wrapRef.current;
    const host = hostRef.current;
    if (!wrap || !host) return;
    const fit = () => {
      host.style.transform = `scale(${wrap.clientWidth / boardWidth})`;
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(wrap);
    return () => ro.disconnect();
  }, [boardWidth]);

  return { wrapRef, hostRef };
}
