# Hackathon Website: Setup, Conventions & Integration Guide

> **Repo layout:** the website lives in `frontend/`, so every `src/...` path and every npm command in this guide is relative to `frontend/` (run `cd frontend` first). `backend/` is reserved for a future API. On Vercel/Netlify set the **Root Directory** to `frontend`.

Stack: **React + Vite + TypeScript + Tailwind v4 + Motion + react-router-dom**
Theme: crime / case-file (dark board, paper evidence, red thread)
Owner of this document: Person 1 (foundation lead). Everyone follows it.

---

## 1. Project setup (Person 1 does this first)

```bash
# inside the already-cloned repo
npm create vite@latest . -- --template react-ts
npm install

# core
npm i motion react-router-dom lucide-react clsx tailwind-merge
# styling
npm i tailwindcss @tailwindcss/vite
# fonts (self-hosted)
npm i @fontsource/special-elite @fontsource-variable/inter
# dev
npm i -D @types/node prettier eslint-plugin-react-hooks
```

**vite.config.ts**

```ts
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import path from "path";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: { alias: { "@": path.resolve(__dirname, "./src") } },
});
```

**tsconfig.app.json** (add inside `compilerOptions`)

```json
"baseUrl": ".",
"paths": { "@/*": ["src/*"] }
```

**.prettierrc**

```json
{ "semi": true, "singleQuote": false, "trailingComma": "all", "printWidth": 90 }
```

Import Motion from `"motion/react"` (not `framer-motion`).

---

## 2. Folder structure

```
src/
├── main.tsx
├── App.tsx                  # router only
├── index.css                # Tailwind + theme tokens (Person 1 owns)
├── pages/
│   ├── Landing.tsx          # stacks sections in order
│   └── Register.tsx
├── sections/                # one folder per section, one owner each
│   ├── Hero/index.tsx
│   ├── About/index.tsx
│   ├── Theme/index.tsx
│   ├── Timeline/index.tsx
│   ├── Prizes/index.tsx
│   ├── Sponsors/index.tsx
│   ├── FAQ/index.tsx
│   └── Footer/index.tsx
├── components/
│   ├── layout/Navbar.tsx
│   └── ui/                  # shared, Person 1 owns
│       ├── Container.tsx
│       ├── SectionHeading.tsx
│       ├── CaseFilePaper.tsx
│       ├── Pin.tsx
│       ├── Button.tsx
│       └── Reveal.tsx
├── data/                    # all content lives here
│   ├── site.ts
│   ├── timeline.ts
│   ├── prizes.ts
│   ├── sponsors.ts
│   └── faqs.ts
├── hooks/
│   └── useCountdown.ts
├── lib/
│   └── cn.ts
└── assets/
    ├── images/
    ├── video/
    └── sponsors/
public/                      # favicon, og-image.png, hero poster
```

Section-private subcomponents live **inside** that section's folder (e.g. `sections/Prizes/PrizeCard.tsx`). Only truly shared pieces go in `components/ui`.

---

## 3. Theme tokens

**src/index.css**

```css
@import "tailwindcss";
@import "@fontsource/special-elite";
@import "@fontsource-variable/inter";

@theme {
  /* colors */
  --color-ink: #0c0c0e;          /* page background */
  --color-board: #17120f;        /* alternate section background (dark wood/board) */
  --color-paper: #e9dfc4;        /* case-file paper */
  --color-paper-dark: #cdbf9c;   /* paper shadow / borders */
  --color-evidence: #c1121f;     /* red: thread, stamps, CTA */
  --color-evidence-glow: #ff3b47;
  --color-tape: #d9c46a;         /* masking tape strips */
  --color-chalk: #f4f1ea;        /* main light text on dark */
  --color-muted: #9a948a;        /* secondary text on dark */

  /* fonts */
  --font-display: "Special Elite", "Courier New", monospace;
  --font-sans: "Inter Variable", system-ui, sans-serif;

  /* shadows */
  --shadow-paper: 0 10px 25px -8px rgb(0 0 0 / 0.6);
}

html {
  scroll-behavior: smooth;
  background: var(--color-ink);
}

body {
  font-family: var(--font-sans);
  color: var(--color-chalk);
  -webkit-font-smoothing: antialiased;
}

/* offset anchor jumps for the sticky navbar */
section[id] {
  scroll-margin-top: 5rem;
}

@media (prefers-reduced-motion: reduce) {
  html { scroll-behavior: auto; }
}
```

**Usage:** `bg-ink`, `bg-board`, `bg-paper`, `text-evidence`, `font-display`, `shadow-paper`, etc.

**Rules**
- Headings and labels: `font-display`. Body text: `font-sans`.
- Never hardcode hex values in components. Use the tokens. If you need a new color, ask Person 1 to add a token.
- Alternate section backgrounds (`bg-ink` / `bg-board`) for rhythm.
- Standard section wrapper: `py-20 md:py-28`, content inside `<Container>`.
- Breakpoints: design **mobile-first**; `md` (768) and `lg` (1024) are the main switches.

---

## 4. Shared components (Person 1 builds these before others start)

**lib/cn.ts**

```ts
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
export const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));
```

**components/ui/Container.tsx**

```tsx
import { cn } from "@/lib/cn";
export default function Container({ className, ...props }: React.ComponentProps<"div">) {
  return <div className={cn("mx-auto w-full max-w-6xl px-5 md:px-8", className)} {...props} />;
}
```

**components/ui/SectionHeading.tsx**

```tsx
type Props = { eyebrow?: string; title: string; subtitle?: string };
export default function SectionHeading({ eyebrow, title, subtitle }: Props) {
  return (
    <div className="mb-12 text-center">
      {eyebrow && (
        <p className="font-display text-sm uppercase tracking-[0.3em] text-evidence">{eyebrow}</p>
      )}
      <h2 className="mt-2 font-display text-3xl md:text-5xl">{title}</h2>
      {subtitle && <p className="mx-auto mt-4 max-w-2xl text-muted">{subtitle}</p>}
    </div>
  );
}
```

**components/ui/CaseFilePaper.tsx** (used by Timeline, Prizes, FAQ, Sponsors)

```tsx
import { cn } from "@/lib/cn";
type Props = React.ComponentProps<"div"> & { tape?: boolean; rotate?: number };
export default function CaseFilePaper({ className, tape, rotate = 0, style, children, ...props }: Props) {
  return (
    <div
      className={cn("relative bg-paper p-5 text-ink shadow-paper", className)}
      style={{ transform: `rotate(${rotate}deg)`, ...style }}
      {...props}
    >
      {tape && (
        <span className="absolute -top-3 left-1/2 h-6 w-20 -translate-x-1/2 rotate-[-2deg] bg-tape/80" />
      )}
      {children}
    </div>
  );
}
```

**components/ui/Pin.tsx**

```tsx
export default function Pin({ className = "" }: { className?: string }) {
  return (
    <span
      className={`block h-4 w-4 rounded-full bg-evidence shadow-[0_2px_4px_rgb(0_0_0/0.6)] ring-2 ring-evidence-glow/40 ${className}`}
    />
  );
}
```

**components/ui/Button.tsx**

```tsx
import { cn } from "@/lib/cn";

type Props = React.ComponentProps<"a"> & { variant?: "primary" | "ghost" };
export default function Button({ variant = "primary", className, ...props }: Props) {
  return (
    <a
      className={cn(
        "inline-flex items-center justify-center rounded-sm px-6 py-3 font-display text-sm uppercase tracking-widest transition",
        variant === "primary" &&
          "bg-evidence text-chalk shadow-[0_0_20px_rgb(193_18_31/0.4)] hover:bg-evidence-glow",
        variant === "ghost" && "border border-chalk/30 hover:border-chalk",
        className,
      )}
      {...props}
    />
  );
}
```

(For internal routes use `<Link>` from react-router with the same classes, or wrap Button.)

**components/ui/Reveal.tsx** (the **only** scroll-reveal everyone uses)

```tsx
import { motion, useReducedMotion } from "motion/react";

type Props = { children: React.ReactNode; delay?: number; y?: number; className?: string };
export default function Reveal({ children, delay = 0, y = 24, className }: Props) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      className={className}
      initial={reduce ? false : { opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.25 }}
      transition={{ duration: 0.6, delay, ease: "easeOut" }}
    >
      {children}
    </motion.div>
  );
}
```

---

## 5. Data files (placeholders pushed with the skeleton)

All content comes from `src/data/`. No hardcoded copy inside components.

```ts
// data/site.ts
export const site = {
  name: "HACKATHON NAME",
  tagline: "Every case has a solution.",
  startDate: "2026-00-00T09:00:00+05:30",
  venue: "Venue, City",
  registerUrl: "https://example.com/register", // external form, if used
  contact: { email: "team@example.com", phone: "+91 00000 00000" },
  socials: { instagram: "#", linkedin: "#", github: "#" },
};

// data/timeline.ts
export type TimelineItem = { id: string; time: string; title: string; description: string };
export const timeline: TimelineItem[] = [];

// data/prizes.ts
export type Prize = { id: string; title: string; amount: string; x: number; y: number; rotate: number };
export const prizes: Prize[] = [];

// data/sponsors.ts
export type Sponsor = { id: string; name: string; logo: string; url?: string };
export const sponsors: Sponsor[] = [];

// data/faqs.ts
export type Faq = { id: string; question: string; answer: string };
export const faqs: Faq[] = [];
```

---

## 6. Routing & page skeleton

```tsx
// App.tsx
import { BrowserRouter, Routes, Route } from "react-router-dom";
import Landing from "@/pages/Landing";
import Register from "@/pages/Register";

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/register" element={<Register />} />
      </Routes>
    </BrowserRouter>
  );
}
```

```tsx
// pages/Landing.tsx: section `id`s must match the Navbar links
<>
  <Navbar />
  <main>
    <Hero />      {/* id="hero" */}
    <About />     {/* id="about" */}
    <Theme />     {/* id="theme" */}
    <Timeline />  {/* id="timeline" */}
    <Prizes />    {/* id="prizes" */}
    <Sponsors />  {/* id="sponsors" */}
    <FAQ />       {/* id="faq" */}
  </main>
  <Footer />      {/* id="contact" */}
</>
```

Registration section on the landing page: a heading plus a Button linking to `/register` (internal `<Link>`) or the external URL from `site.ts`. Navbar "Register" is the highlighted CTA and uses the same target.

---

## 7. Animation rules (keeps the site cohesive and "less animated")

1. Scroll reveals use `<Reveal>` only, with `once: true`. Nothing replays.
2. Animate only `transform`, `opacity`, and SVG `pathLength`. Never width, height, top, or left.
3. Every custom animation must respect `useReducedMotion()` (render the final state instantly).
4. One "wow" moment per section, at most.
5. Durations: 0.4 to 0.8 s for UI, up to ~3 s total for sequenced pieces (Prizes thread).
6. The Hero video: `muted autoPlay loop playsInline`, a `poster` image, a compressed file (target under 5 MB, also provide `.webm`), and a dark overlay for text contrast.
7. Lazy-load anything below the fold (images with `loading="lazy"`; heavy components with `React.lazy` if needed).
8. Test every animation on a real phone, not only the desktop browser.

---

## 8. Git workflow

**Branches:** `main` is always deployable. Work happens on `feat/<section>` (e.g. `feat/hero`, `feat/prizes`, `fix/navbar-mobile`).

**Rules**
1. Protect `main` in GitHub settings: require a pull request before merging.
2. Small PRs, merged at least once a day. Long-lived branches cause painful conflicts.
3. Pull `main` into your branch before opening a PR (`git pull origin main`).
4. Commit messages: `feat(hero): add scroll-pinned intro`, `fix(prizes): align pins on mobile`.
5. **Ownership:** only edit your own section folder. Need a change elsewhere? Message the owner.
6. **Only Person 1** edits `index.css`, `components/ui/*`, `App.tsx`, `Landing.tsx` structure, `vite.config.ts`, and `package.json` dependencies. Need a new package? Ask first so there's one `package-lock.json` change per PR.
7. Run `npm run build` before opening a PR. If the build fails, the PR isn't ready.
8. Large assets (video, big images) are compressed before committing. Don't commit raw files over ~5 MB. Keep originals in a shared drive.

**.gitignore** must include: `node_modules`, `dist`, `.env*`, `.DS_Store`.

---

## 9. Ownership map

| Person | Sections | Also owns |
|---|---|---|
| Person 1 | Hero, Navbar, Footer | Setup, tokens, `ui/` components, deployment, integration |
| Person 2 | Prizes, Sponsors, Registration page | `data/prizes.ts`, `data/sponsors.ts` |
| Person 3 | Timeline, FAQ, About, Theme | `data/timeline.ts`, `data/faqs.ts` |

---

## 10. Deployment (Vercel, recommended)

1. Push `main` to GitHub.
2. Import the repo on vercel.com. Framework preset **Vite**, build command `npm run build`, output `dist`.
3. Add `vercel.json` at the repo root so `/register` works on refresh (SPA fallback):

```json
{ "rewrites": [{ "source": "/(.*)", "destination": "/" }] }
```

4. Every PR gets an automatic **preview URL**, so use it for review and for testing on phones.
5. Custom domain later: Vercel → Settings → Domains.
6. Before launch, add to `index.html`: title, meta description, `og:title`, `og:description`, `og:image` (put `og-image.png`, 1200×630, in `public/`), favicon, and `theme-color`.

(Netlify works too. It needs a `public/_redirects` file containing `/* /index.html 200`.)

---

## 11. Final integration checklist (Person 1 runs this in the last stretch)

**Content**
- [ ] All placeholder text replaced with real copy; no "Lorem ipsum" or `#` links
- [ ] Dates, venue, contact details, and register URL correct in `site.ts`
- [ ] Sponsor logos present, with alt text

**Functionality**
- [ ] Navbar links scroll to the right sections (offset correct under the sticky bar)
- [ ] Register button works from the navbar, the registration section, and the footer
- [ ] `/register` loads on a hard refresh in production
- [ ] All external links open in a new tab with `rel="noopener noreferrer"`

**Design**
- [ ] Consistent spacing, fonts, and colors (no hardcoded hex)
- [ ] Checked at 360px, 390px, 768px, 1024px, and 1440px widths
- [ ] Prizes and Timeline have working mobile (vertical) layouts
- [ ] No horizontal scrolling anywhere

**Performance & accessibility**
- [ ] Hero video compressed, with a poster fallback; the page works if the video fails
- [ ] Images in WebP, sized correctly, lazy-loaded below the fold
- [ ] `prefers-reduced-motion` tested (all content still visible)
- [ ] Text contrast readable over video and images
- [ ] Lighthouse mobile score reviewed (aim for 85+ on performance)
- [ ] Keyboard navigation works (FAQ toggles, navbar links); focus states visible

**Release**
- [ ] `npm run build` passes with no errors
- [ ] Preview deploy reviewed by all three people on real phones
- [ ] OG tags tested by sharing the link in WhatsApp or LinkedIn
- [ ] Merge to `main` → production deploy → click through the live site once more

---

## 12. First-day order of work

1. **Person 1:** run Section 1, add the tokens (3), shared components (4), data placeholders (5), and the router/page skeleton (6). Push to `main` and tell the team.
2. **All three:** pull `main`, create your branches, and build a **static version** (real content, no animation) of your sections.
3. **Next:** add animations section by section, following Section 7.
4. **Last:** responsive pass, the checklist in Section 11, deploy.
