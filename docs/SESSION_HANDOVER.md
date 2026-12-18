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
