# Session Handover

## 2026-12-18 — "Missing CSRF token" on profile upload / onboarding
**Completed:** CSRF no longer depends on the JS-readable cookie being visible.
**Changed files:**
- backend/src/core/middleware.js — requireCsrf: header required; validated against the session-bound token (DB); cookie double-submit only when no session.
- backend/src/modules/auth/index.js — GET /auth/me now returns `csrfToken`.
- frontend/src/lib/apiClient.js — keeps session CSRF token in memory (from /auth/me), lazily fetches it if the cookie is unreadable, clears it on auth POSTs / 401 / CSRF_INVALID.
**Tests:** requireCsrf unit-checked (5/5 cases pass); frontend `vite build` OK; backend integration tests need MySQL (not run).
**Unresolved:** confirm production env (see TECHNICAL_DECISIONS.md).
**Next action:** redeploy backend + frontend, log out/in once, retry upload + onboarding.

## 2026-12-18 (2) — "Illegal mix of collations" on POST /user/onboarding
**Cause:** `NULLIF(?, '')` in handleCompleteOnboarding's UPDATE compared a bound parameter (connection collation utf8mb4_general_ci, because mysql2 `charset: 'utf8mb4'` maps to general_ci) with a literal under utf8mb4_unicode_ci. Both COERCIBLE, so MySQL could not pick one.
**Changed files:** backend/src/modules/userPortal/index.js (empty-string→NULL done in JS; no NULLIF), backend/src/core/db.js (`charset: 'UTF8MB4_UNICODE_CI'`, matches schema).
**Tests:** syntax check OK; mysql2 resolves charset id 224 (utf8mb4_unicode_ci). Not run against a live DB (no MySQL here).
**Next action:** redeploy backend, retry onboarding; grep Hostinger log for any other "Illegal mix of collations".

## 2026-12-19 — Pre-push audit (landing scroll + navbar routing)
**Completed:** Full audit of landing scrolling, navbar anchors/routes, build, lint, backend migrations and integration tests.
**Bug found + fixed:** On mobile, tapping an in-page nav link (About/Themes/Timeline/Prizes/Sponsors/Contact) scrolled to the wrong spot (section landed ~534px below the top instead of under the navbar) because the whole `<header>`, including the open menu, was measured for the offset.
**Changed files:**
- frontend/src/lib/headerOffset.js (new) — `getHeaderOffset()`.
- frontend/src/components/layout/Navbar.jsx — scrollToAnchor uses it.
- frontend/src/App.jsx — ScrollManager hash scroll uses it.
- frontend/src/pages/Landing.jsx — indentation only.
- backend/.env.example — added DB_QUEUE_LIMIT, DB_CONNECT_TIMEOUT_MS, COOKIE_DOMAIN (commented), DEPLOY_NOTIFY_EMAIL (commented).
**Tests:**
- Frontend `vite build` OK; `oxlint` 0 errors, 43 warnings (mostly react set-state-in-effect).
- Headless Chromium: every anchor lands at the navbar edge (65px) on desktop and mobile; cross-page (/faq -> /#about etc.), deep links (/#prizes), brand click, back-button scroll restore, unknown-route fallback, mobile menu close-on-click all pass; no horizontal overflow; no JS errors.
- Backend: `node --check` on all files OK; all 9 migrations applied on MariaDB 10.11; seed-superadmin OK; public endpoints 200; maintenance toggle verified; `npm run test:phase4` 5/5 pass (needed `payment_settings.upi_id` set); DB connection collation is utf8mb4_unicode_ci and no `NULLIF(?, '')` remains.
**Not tested:** real SMTP, Cloudinary uploads, the first-visit intro video with H.264 (headless Chromium), Hostinger production env/cookies, the live CSRF + onboarding flow end to end.
**Unresolved:** see LAUNCH_STATUS.md (Sections order in prod; stale .tsx duplicates; backend/.env contains real secrets locally, keep it untracked).
**Next action:** `git add -A` (new maintenance files are untracked), commit, push, run `npm run migrate` on production, redeploy, then check anchors on a phone.

## 2026-12-19 (2) — `Error: read ECONNRESET` on GET /api/v1/public/bootstrap
**Cause:** the database server/network reset an idle pooled connection; the next query on it failed (code ECONNRESET, fatal). Typical of remote or shared MySQL (e.g. Hostinger) after the app sits idle.
**Changed files:** backend/src/core/db.js (keep-alive, idle recycling, bounded retry for reads and for BEGIN), backend/.env.example (DB_MAX_IDLE, DB_IDLE_TIMEOUT_MS).
**Tests:** reproduced with a TCP proxy that RSTs pooled sockets: old db.js failed (read FAIL, then uncaught crash); new db.js recovered in 3/3 runs for both `query` and `withTransaction`. `KILL` of connections, `npm run test:phase4` (5/5) and GET /public/bootstrap (200) pass. Not run against the real remote DB.
**Unresolved:** if ECONNRESET still appears on every request (not just after idle), it is a network/firewall/SSL issue, not staleness: check DB_HOST/DB_PORT, whether the remote host allows your IP (Hostinger Remote MySQL), and DB_SSL.
**Next action:** restart backend locally, load the site, wait a few minutes idle, reload; then redeploy.
