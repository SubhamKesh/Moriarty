# MORIARTY 2K27 — SEO & Social Sharing Guide

## 1. Editing Keywords & Meta Copy (No Code Changes Required)
All titles, meta descriptions, Open Graph / Twitter copy, keywords, structured data facts, and sitemap priorities live in one file:

- `frontend/seo/seo-keywords.json`

After editing `seo-keywords.json`, run:
```bash
cd frontend
npm run seo:check
npm run build
```
`npm run build` automatically runs `scripts/prerender-seo.mjs` (zero extra dependencies) to regenerate:
- `public/robots.txt`, `public/sitemap.xml`, `public/site.webmanifest` (and copies into `dist/`)
- Static prerendered HTML for `/`, `/register`, `/faq`, `/how-to-reach`, `/notices`, `/gallery`
- Static `noindex, follow` shells for `/terms`, `/organisers/ieee`, `/organisers/gdg`
- `dist/register-invite.html` (served automatically by `.htaccess` on `/register?ref=CODE` with the Invite Share Card while preserving `moriarty_referral_code`)
- `dist/404.html` (`noindex, nofollow`)

## 2. Share Cards (`1200×630`)
- **Base Card:** `frontend/public/og-base.jpg` (`129 KB`) — used for normal links across the site.
- **Invite Card:** `frontend/public/og-invite.jpg` (`121 KB`) — used for `https://moriarty.gcettb.in/register?ref=CODE` (contains zero referrer PII).
- Both are sized under 150 KB to stay well below WhatsApp's ~300 KB preview limit.

## 3. Hostinger Shared Hosting Deployment
Upload the full contents of `frontend/dist/` (including `.htaccess`, `robots.txt`, `sitemap.xml`, `site.webmanifest`, `og-base.jpg`, `og-invite.jpg`, `register-invite.html`, `404.html`, and all prerendered route folders) to your `public_html` directory for `moriarty.gcettb.in`.

For the backend subdomain (`api.moriarty.gcettb.in`), `backend/src/core/http.js` sends `X-Robots-Tag: noindex, nofollow` on all responses and `backend/src/server.js` serves `GET /robots.txt` with `Disallow: /`.

## 4. Needs From You (Placeholders)
1. **Public contact email:** Replace `"CONTACT_EMAIL_PLACEHOLDER"` in `frontend/seo/seo-keywords.json` (`global.event.contactEmail`) once confirmed, then rebuild.
2. **Organization logo & favicons:** Replace `"ORGANIZATION_LOGO_URL_PLACEHOLDER"` in `frontend/seo/seo-keywords.json` (`global.organization.logoUrl`) and add PNG/ICO favicon sizes to `frontend/public/` + `site.webmanifest` when ready.
3. **Chapter organiser pages (`/organisers/ieee`, `/organisers/gdg`):** Currently set to `noindex, follow` until real organiser profiles replace fallback placeholders. Flip `pages.organisers.indexable` and `inSitemap` to `true` once real profiles are live.

## 5. Post-Launch Verification Checklist
- Verify `https://moriarty.gcettb.in/robots.txt` and `https://moriarty.gcettb.in/sitemap.xml` return `200 OK`.
- Verify `https://api.moriarty.gcettb.in/robots.txt` returns `Disallow: /` and `X-Robots-Tag: noindex, nofollow`.
- Test share previews on WhatsApp, Telegram, Discord, LinkedIn Post Inspector, and X Card Validator for both `https://moriarty.gcettb.in/` (Base Card) and `https://moriarty.gcettb.in/register?ref=TEST` (Invite Card).
- Validate JSON-LD with Google Rich Results Test (`Event`, `Organization`, `WebSite`, `FAQPage`, `BreadcrumbList`).
- When ready later, verify domain ownership in Google Search Console & Bing Webmaster Tools and submit `https://moriarty.gcettb.in/sitemap.xml`.
