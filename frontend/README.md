# Hackathon Website

React + Vite + TypeScript + Tailwind v4 + Motion + react-router-dom.
Theme: crime / case file. Full conventions are in [`../docs/SETUP_GUIDE.md`](../docs/SETUP_GUIDE.md).

## Run it

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # type-check + production build (run before every PR)
npm run lint       # oxlint
npm run preview    # serve the production build locally
```

## Where things live

| Path | What | Owner |
|---|---|---|
| `src/index.css` | Tailwind + theme tokens | Person 1 |
| `src/components/ui/*` | Shared components (`Reveal`, `CaseFilePaper`, `Pin`, `Button`, `Marquee`...) | Person 1 |
| `src/sections/Hero`, `Footer`, `components/layout/Navbar.tsx` | Hero, Footer, Navbar | Person 1 |
| `src/sections/Prizes`, `Sponsors`, `Registration`, `pages/Register.tsx` | Prizes board, Sponsors, Registration | Person 2 |
| `src/sections/Timeline`, `FAQ`, `About`, `Theme` | Timeline, FAQ, About, Theme | Person 3 |
| `src/data/*` | All site content (edit data, not components) | Section owner |

## Team rules (short version)

1. Branch per section: `feat/hero`, `feat/prizes`, `feat/timeline`. Open small PRs into `main`.
2. Only edit your own section folder. Shared files (`index.css`, `components/ui`, `App.tsx`, `package.json`) go through Person 1.
3. Use theme tokens (`bg-ink`, `text-evidence`, `font-display`), never raw hex values.
4. Scroll reveals use `<Reveal>`. Animate only transform, opacity, and SVG `pathLength`. Respect `prefers-reduced-motion`.
5. Run `npm run build` before opening a PR.

## Deploy

Import the repo on Vercel (Vite preset). `vercel.json` already handles the `/register` refresh fallback.
