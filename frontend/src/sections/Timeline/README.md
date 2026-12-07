# Timeline: cinematic detective board

A pinned, scroll-scrubbed scene. The camera follows a zigzag trail across a black investigation
board, visiting each clue once, then pulls back to reveal the whole web of strings.

## Where things are

| File | Job |
|---|---|
| `config.ts` | **Every tunable**: colours, board and card sizes, zoom levels, timing, scroll length, snap, thread look |
| `layout.ts` | Pure maths: card positions, pins, string paths, camera zoom and focus point. No DOM, no GSAP |
| `useBoardCamera.ts` | **All motion**: one pinned, scrubbed GSAP timeline + one virtual camera |
| `InvestigationBoard.tsx` | The single coordinate system: cards (HTML) + one SVG layer for strings and pins |
| `TimelineCard.tsx`, `EvidenceThread.tsx` | One card, one string (+ amber comet + junction pin) |
| `index.tsx` | Wires it together; reduced-motion fallback |
| `timeline.css` | Paper, pins, strings, HUD (colours come from `config.ts`) |
| `useBoardMode.ts` | Portrait and low-end device detection |

Content comes from `src/data/timeline.ts` (`id`, `title`, `date`, `description`). Add or remove entries
and the route, zoom stops, scroll length and counter all follow. Extra fields (`kind`, `image`,
`label`) are ignored.

## Tuning the feel (all in `config.ts`)

- Scroll distance: `SCROLL.screensPerUnit` (smaller = snappier); smoothing: `SCROLL.scrub`.
- Zoom on a clue: `CAMERA.closeWidthFrac`, `maxZoom`; pull-back between clues: `CAMERA.travelDip`;
  left/right alternation: `CAMERA.focusOffsetX`; overview margin: `CAMERA.fitMargin`.
- Pace: `TIMING.travel`, `dwell`, `lastDwell` (rest on the last clue), `zoomOut`, `finalHold`.
- Zigzag: `BOARD.landscape.rows`, `stepX`, jitter arrays; `CARD.rotations`.
- Strings: `THREAD.*` (width, sag, glow length, junction pins, `webSkip`); colours: `COLORS`.

## How the camera works

`cam = { cx, cy, z }` (board point to look at + zoom) is tweened by the timeline; one transform
(`translate3d` + `scale`) is written to `.tc-board` per update. No React state per frame, and the
viewport is measured only when ScrollTrigger refreshes (load / resize), so resizing re-centres the
camera correctly. Cards dim and brighten with `opacity`; strings are laid with `stroke-dashoffset`.

## Performance and accessibility

- Only `transform`, `opacity` and `stroke-dashoffset` change at runtime. `will-change` is applied to
  the board only while the section is on screen. No filters, blurs, canvas or WebGL.
- Native scrolling is never intercepted. When scrolling stops, ScrollTrigger's own `snap` eases to the
  nearest clue (more than halfway commits); wheel and touch input are not blocked.
- Phones / portrait use a compact two-column zigzag, and descriptions fade out in the overview.
- "Lite" mode (<= 4 cores, <= 4 GB, or data-saver) drops grain, the glow halo and card shadows.
- `prefers-reduced-motion`: no pinning or scrubbing; a plain readable grid of the same cards.
- Cards are real HTML in an ordered list; the SVG is `aria-hidden`; a skip link is provided.
