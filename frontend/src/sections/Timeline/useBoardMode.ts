import { useSyncExternalStore } from "react";

const PORTRAIT_QUERY = "(max-width: 767px), (max-aspect-ratio: 1/1)";

function subscribe(onChange: () => void) {
  const mq = window.matchMedia(PORTRAIT_QUERY);
  mq.addEventListener("change", onChange);
  return () => mq.removeEventListener("change", onChange);
}

/** True on phones / portrait windows: the board switches to a vertical zigzag layout. */
export function useIsPortrait(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(PORTRAIT_QUERY).matches,
    () => false,
  );
}

type NavigatorHints = Navigator & {
  deviceMemory?: number;
  connection?: { saveData?: boolean };
};

/**
 * Cheap feature detection for weak devices. "Lite" keeps the full experience (camera, thread,
 * reveals) but drops expensive static effects and parallax and shortens the scroll distance.
 */
export function detectLite(): boolean {
  if (typeof navigator === "undefined") return false;
  const nav = navigator as NavigatorHints;
  const cores = nav.hardwareConcurrency ?? 8;
  const memory = nav.deviceMemory ?? 8;
  return cores <= 4 || memory <= 4 || nav.connection?.saveData === true;
}
