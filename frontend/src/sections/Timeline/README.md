# Timeline: detective investigation board

A scroll-driven, pinned scene. The visitor follows a red thread from clue to clue across a Victorian
investigation board; the camera travels to each clue, then pulls back to reveal the whole board.

## Change the events

Everything the visitor reads comes from **`src/data/timeline.ts`**. Edit the array, nothing else:

```ts
{
  id: "t2",                       // unique
  title: "Hacking begins",
  date: "Day 1, 11:00",           // shown exactly as written ("TBA" is fine)
  description: "The clock starts. Build something worth investigating.",
  kind: "polaroid",               // optional look (see below)
  label: "Exhibit C",             // optional handwritten annotation
  image: "/photo.webp",           // optional, used by "polaroid" instead of the default sketch
  placeholder: true,              // optional marker for stand-in entries
}
```

Entries marked `placeholder: true` ("Registration opens", "Results announced") still need real details.

## Add or remove clues

Add or delete an object in the array. That's it. Layout, thread paths, camera stops, scroll length and
the "Exhibit 03 / 06" counter are all derived from `timeline.length`. 5 to 8 clues look best; beyond
that cards shrink automatically so same-row cards never overlap.

`kind` is one of `parchment`, `gazette`, `envelope`, `polaroid`, `telegram`, `certificate`. If you leave
it out, kinds cycle in that order.

## How it is organised

| File | Responsibility |
|---|---|
| `src/data/timeline.ts` | Content only |
| `layout.ts` | Pure maths: card positions, pins, thread paths, camera zoom. No DOM, no GSAP |
| `Board.tsx`, `Evidence.tsx`, `BrassPin.tsx`, `Decor.tsx`, `paper.ts`, `timeline.css` | Presentation (static markup + CSS) |
| `useInvestigationTimeline.ts` | **All** motion: one pinned, scrubbed GSAP timeline + ScrollTrigger |
| `useBoardMode.ts` | Portrait detection and low-end device detection |
| `useStaticFit.ts` | Scales the finished board for reduced-motion users |
| `index.tsx` | Wires the above together |

Animation hooks that CSS and the timeline share (keep these names): `.inv-ra` (title + date),
`.inv-rb` (description), `[data-shade]` (focus dimming), `[data-clue]`, `[data-pin]`, `[data-seg]`.

## Tuning the feel

All in `useInvestigationTimeline.ts`:

- `BEAT` : timeline length of one clue (arrive, reveal, dwell).
- `dip` : how far the camera pulls back while travelling between clues (smaller = bigger arc).
- `scrollScreens` : how many screens of scrolling the whole scene takes.
- `STUB` : how much of the first thread is already drawn as a loose end on entry.

Zoom levels live in `closeZoom` / `fitZoom` in `layout.ts`. Card positions, rotations and the board
size are in `computeLayout` (landscape and portrait variants).

## Performance and accessibility notes

- Only `transform`, `opacity` and `stroke-dashoffset` change at runtime. Textures, shadows and
  clip-paths are static and painted once. No React state changes per frame.
- Mobile / portrait uses a separate vertical zigzag board; the camera follows it the same way.
- "Lite" mode (4 or fewer cores, 4 GB or less memory, or data-saver) drops parallax and the costliest
  static effects and shortens the scroll distance.
- `prefers-reduced-motion`: no pinning or scrubbing; the finished board is shown with a readable list.
- The board is `aria-hidden`; every event is also in an ordered list in the DOM (screen-reader-only
  while animating, visible in reduced-motion mode). A "Skip timeline animation" link is provided.
- Fonts used here: IM Fell English and Caveat (via `@fontsource`), plus the existing Special Elite.
