// VISUAL CONFIG for the detective timeline: colours, thread, pins, cards and type.
// Every value here is turned into a CSS variable (see boardCssVars) and read by timeline.css,
// so changing a colour or font here is the only edit needed.
import type { CSSProperties } from "react";
import type { TimelineMode } from "../hooks/useTimelineMode";
import { getLayout } from "./layout";

export const visualConfig = {
  colors: {
    backgroundPrimary: "#0b0908", // darkest wall behind the board
    backgroundSecondary: "#1a120d", // lighter wall / lamp-lit area
    lamp: "rgb(255 170 80 / 0.16)", // warm light spilling in from the lower left
    parchment: "#e6d6ae", // paper highlight
    parchmentAged: "#c9b183", // paper shadow side
    parchmentBurn: "#7a5226", // burnt / stained edges
    ink: "#2a1d12", // text on paper
    inkSoft: "#5b4630", // secondary text on paper
    burgundy: "#5a1620", // wax seals, accents
    gold: "#c9a24b", // antique gold: certificate, pins
    sepia: "#8a6a3f", // photographs
    charcoal: "#3a3633", // envelope paper
    cork: "#7b5a3c",
    corkDark: "#4a3524",
    frame: "#3b2415", // wooden frame
    frameLight: "#6a4529",
  },
  thread: {
    color: "#b3121c", // crimson
    width: 3.2, // in board units (the board is ~1600 units wide on desktop)
    widthMobile: 5, // thicker on the narrower mobile board
    shadowOpacity: 0.35,
    sag: 22, // how far a thread droops under gravity (board units)
  },
  pin: {
    size: 22, // board units
    color: "#e0b95e",
    colorDark: "#8a6a22",
  },
  card: {
    shadow: "0 14px 22px -10px rgb(0 0 0 / 0.75), 0 2px 3px rgb(0 0 0 / 0.35)",
    borderColor: "rgb(90 62 30 / 0.55)",
    activeGlow: "rgb(255 206 120 / 0.55)", // glow behind the card being investigated
  },
  typography: {
    // Special Elite is already loaded by the site. Swap in a handwriting font here if you add one.
    display: '"Special Elite", "Courier New", monospace',
    hand: '"Segoe Script", "Snell Roundhand", "Brush Script MT", cursive',
    body: '"Special Elite", "Courier New", monospace',
    // Font sizes as a fraction of card width, so text scales with the card on every layout.
    titleSize: 0.082,
    dateSize: 0.058,
    textSize: 0.05,
    labelSize: 0.04,
  },
};

export type VisualConfig = typeof visualConfig;

/** Turns the visual config into CSS custom properties for the section root. */
export function boardCssVars(mode: TimelineMode, pinTopOffset: number): CSSProperties {
  const { colors: c, thread, pin, card, typography: t } = visualConfig;
  const layout = getLayout(mode);
  const vars: Record<string, string> = {
    "--tl-bg-primary": c.backgroundPrimary,
    "--tl-bg-secondary": c.backgroundSecondary,
    "--tl-lamp": c.lamp,
    "--tl-parchment": c.parchment,
    "--tl-parchment-aged": c.parchmentAged,
    "--tl-parchment-burn": c.parchmentBurn,
    "--tl-ink": c.ink,
    "--tl-ink-soft": c.inkSoft,
    "--tl-burgundy": c.burgundy,
    "--tl-gold": c.gold,
    "--tl-sepia": c.sepia,
    "--tl-charcoal": c.charcoal,
    "--tl-cork": c.cork,
    "--tl-cork-dark": c.corkDark,
    "--tl-frame": c.frame,
    "--tl-frame-light": c.frameLight,
    "--tl-thread": thread.color,
    "--tl-thread-width": String(mode === "mobile" ? thread.widthMobile : thread.width),
    "--tl-thread-shadow": String(thread.shadowOpacity),
    "--tl-pin-size": `${pin.size}px`,
    "--tl-pin": pin.color,
    "--tl-pin-dark": pin.colorDark,
    "--tl-card-shadow": card.shadow,
    "--tl-card-border": card.borderColor,
    "--tl-card-glow": card.activeGlow,
    "--tl-font-display": t.display,
    "--tl-font-hand": t.hand,
    "--tl-font-body": t.body,
    "--tl-title-size": String(t.titleSize),
    "--tl-date-size": String(t.dateSize),
    "--tl-text-size": String(t.textSize),
    "--tl-label-size": String(t.labelSize),
    "--tl-card-w": `${layout.card.width}px`,
    "--tl-card-h": `${layout.card.height}px`,
    "--tl-pin-offset": `${pinTopOffset}px`,
  };
  return vars as CSSProperties;
}
