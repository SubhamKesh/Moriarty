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
