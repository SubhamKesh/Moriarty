/**
 * Height of the fixed top chrome that anchor scrolling must clear:
 * the maintenance banner (if shown) + the navbar bar itself.
 *
 * Do NOT measure the whole <header>: on mobile it also contains the open menu
 * panel, which made anchor jumps overshoot by the panel's height.
 */
export function getHeaderOffset() {
  const header = document.querySelector("header");
  const nav = header?.querySelector("nav");
  if (!header || !nav) return 64;
  const bottom = nav.getBoundingClientRect().bottom - header.getBoundingClientRect().top;
  // +1 covers the header's bottom border so the section edge is not clipped
  return Math.ceil(bottom) + 1 || 65;
}
