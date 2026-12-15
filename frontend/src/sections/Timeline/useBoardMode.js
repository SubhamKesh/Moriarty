import { useSyncExternalStore } from "react";
const PORTRAIT_QUERY = "(max-width: 767px), (max-aspect-ratio: 1/1)";
function subscribe(onChange) {
  const mq = window.matchMedia(PORTRAIT_QUERY);
  mq.addEventListener("change", onChange);
  return () => mq.removeEventListener("change", onChange);
}
function useIsPortrait() {
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(PORTRAIT_QUERY).matches,
    () => false
  );
}
function detectLite() {
  if (typeof navigator === "undefined") return false;
  const nav = navigator;
  const cores = nav.hardwareConcurrency ?? 8;
  const memory = nav.deviceMemory ?? 8;
  return cores <= 4 || memory <= 4 || nav.connection?.saveData === true;
}
export {
  detectLite,
  useIsPortrait
};
