# Moriarty 2K27 — Theme Casebook Drop-In Patch

## Included Files
- `frontend/src/sections/Theme/index.jsx` — Drop-in replacement for the Theme section (preserves `themes` prop from your API/Superadmin Dashboard and `ScrollTrigger.refresh()`).
- `frontend/src/sections/Theme/ThemeBook.jsx` — Interactive 3D flipping detective book (Hardware slides in from the left, Software from the right; pure click-to-flip navigation; pin-free tilted Polaroid; high-contrast archival ink).
- `frontend/src/sections/Theme/ThemePlaceholders.js` — 25 bespoke theme-specific dark-noir SVG placeholders with refCode and keyword fallback.
- `frontend/src/sections/Theme/themeData.js` — `TRACKS`, `BOOK_ASSETS`, `DEFAULT_THEMES`, and `normalizeThemes()` wired to your Superadmin Dashboard's `photoUrl` / `photo` / `imageUrl` fields.
- `frontend/src/sections/Theme/theme-stack.css` — Preserves your section header/picker styles and adds the casebook, directional slide-in, and high-contrast parchment styles.
- `frontend/public/themes/book/` — `cover.webp` and `page-{1,2,3,12,13}.webp`.
- `frontend/src/modules/adminDashboard/panels/ThemesPanel.jsx` — Preserves full theme CRUD, refCode editing, and WebP Cloudinary image uploads/removal while upgrading the dashboard's **Live Book View** to preview the exact 2-page parchment spread (pin-free Polaroid + theme placeholder fallback).
- `frontend/index.html` — Adds `Cinzel`, `Crimson Pro`, `Playfair Display`, and `Special Elite` Google Fonts.

## How to Apply
Extract into the root of your `Moriarty` repository:

```bash
unzip -o moriarty-theme-book-patch.zip -d /path/to/Moriarty
```

Then run `npm run dev` inside `frontend/`. Any image uploaded or updated in your Superadmin Dashboard (`photoUrl`) will automatically override that theme's placeholder in the Polaroid frame.
